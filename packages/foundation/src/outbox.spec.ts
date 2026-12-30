import { Data, Effect, Schema, Semaphore } from "effect";
import {
  KeyValueStore,
  layerMemory,
  make,
} from "effect/persistence/KeyValueStore";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ChangeFailed } from "./failed-change";
import * as Outbox from "./outbox";

class Away extends Data.TaggedError("Away") {}
class Refused extends Schema.TaggedError<Refused>()("Refused", {
  why: Schema.String,
}) {}

/** Puts a value in a cell, which is the same done once or twice. */
const Put = Schema.Struct({ cell: Schema.String, value: Schema.Number });
type PutValue = (typeof Put)["Type"];

const owner = fc.constantFrom("ann", "bob");
const put = fc.record({
  cell: fc.constantFrom("a", "b", "c"),
  value: fc.integer(),
});

/** How the connection is: there, gone, or gone before the answer is back. */
type Connection = "fine" | "away" | "answer lost";
const connection = fc.constantFrom<Connection>("fine", "away", "answer lost");

class Server {
  connection: Connection = "fine";
  signedIn: string | null = "ann";
  /** The cells that nobody may write to. */
  readonly locked = new Set<string>();
  /** The cells that nobody even knows how to write to. */
  readonly broken = new Set<string>();
  /** What it was asked for, whatever came of it. */
  readonly asked: PutValue[] = [];
  /** What it took from whom, in order. */
  readonly taken: (PutValue & { from: string | null })[] = [];

  readonly deliver = (change: PutValue) =>
    Effect.suspend((): Effect.Effect<void, Away | Refused> => {
      this.asked.push(change);
      if (this.connection === "away") return Effect.fail(new Away());
      if (this.broken.has(change.cell)) return Effect.die("Broken");
      const isLocked = this.locked.has(change.cell);
      if (!isLocked) this.taken.push({ ...change, from: this.signedIn });
      if (this.connection === "answer lost") return Effect.fail(new Away());
      return isLocked
        ? Effect.fail(new Refused({ why: change.cell }))
        : Effect.void;
      // The answer takes a moment, in which something else can happen.
    }).pipe(Effect.tap(() => Effect.yieldNow));

  /** What is in each cell of someone's, as left by all it took. */
  cells(from: string) {
    return Object.fromEntries(
      this.taken
        .filter((one) => one.from === from)
        .map(({ cell, value }) => [cell, value]),
    );
  }
}

const cellsAfter = (puts: readonly PutValue[]) =>
  Object.fromEntries(puts.map(({ cell, value }) => [cell, value]));

/** An outbox in a new memory, and the server it sends to. */
const withOutbox = <A>(
  use: (
    open: () => ReturnType<
      typeof Outbox.make<
        PutValue,
        PutValue,
        Away | Refused,
        Refused,
        (typeof Refused)["Encoded"]
      >
    >,
    server: Server,
    store: Effect.Effect<KeyValueStore>,
  ) => Effect.Effect<A>,
): Promise<A> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const store = Effect.succeed(yield* KeyValueStore);
      const turns = yield* Semaphore.make(1);
      const inTurn: Outbox.Turns = (step) => Semaphore.withPermit(turns, step);
      const server = new Server();
      // Opened again, as when the page is closed in between.
      const open = () =>
        Outbox.make({
          store,
          schema: Put,
          deliver: server.deliver,
          refusal: Refused,
          whoAsks: Effect.sync(() => server.signedIn),
          inTurn,
        });
      return yield* use(open, server, store);
    }).pipe(Effect.provide(layerMemory)),
  );

describe("changes made on a device", () => {
  it("all arrive in the end, in order, whatever the connection did", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.tuple(connection, put)), async (steps) => {
        await withOutbox((open, server) =>
          Effect.gen(function* () {
            for (const [state, change] of steps) {
              server.connection = state;
              const outcome = yield* Effect.orDie(
                open().perform("ann", change),
              );
              // Nobody is told that it was sent before the server said so.
              expect(outcome).toBe(state === "fine" ? "sent" : "waiting");
            }
            server.connection = "fine";
            yield* open().send("ann");
            expect(yield* open().list("ann")).toEqual([]);
            expect(server.cells("ann")).toEqual(
              cellsAfter(steps.map(([, change]) => change)),
            );
          }),
        );
      }),
    );
  });

  it("are asked for once each, however many times they are sent at once", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(put, { minLength: 1 }),
        fc.array(fc.constant("send"), { minLength: 2, maxLength: 5 }),
        async (changes, together) => {
          await withOutbox((open, server) =>
            Effect.gen(function* () {
              server.connection = "away";
              for (const change of changes) {
                yield* Effect.orDie(open().perform("ann", change));
              }
              // Without an answer to the first, the others are not tried.
              expect(server.asked).toEqual(changes.map(() => changes[0]));

              server.connection = "fine";
              server.asked.length = 0;
              yield* Effect.all(
                together.map(() => open().send("ann")),
                { concurrency: "unbounded" },
              );
              expect(server.asked).toEqual(changes);
            }),
          );
        },
      ),
    );
  });

  it("wait in the order they were made", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(put), async (changes) => {
        await withOutbox((open, server) =>
          Effect.gen(function* () {
            server.connection = "away";
            for (const change of changes) {
              yield* Effect.orDie(open().perform("ann", change));
            }
            const waiting = yield* open().list("ann");
            expect(waiting.map(({ change }) => change)).toEqual(changes);
            expect(server.taken).toEqual([]);
          }),
        );
      }),
    );
  });

  it("are sent once each when several pages send at the same time", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(put, { maxLength: 5 }),
        fc.integer({ min: 2, max: 4 }),
        async (changes, pages) => {
          await withOutbox((open, server) =>
            Effect.gen(function* () {
              server.connection = "away";
              for (const change of changes) {
                yield* Effect.orDie(open().perform("ann", change));
              }
              server.connection = "fine";
              const sent = yield* Effect.forEach(
                Array.from({ length: pages }),
                () => open().send("ann"),
                { concurrency: "unbounded" },
              );
              expect(sent.flat()).toEqual(changes);
              expect(server.taken).toHaveLength(changes.length);
            }),
          );
        },
      ),
    );
  });

  it("are only ever sent as who made them", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.option(owner), connection, owner, put)),
        async (steps) => {
          await withOutbox((open, server) =>
            Effect.gen(function* () {
              for (const [signedIn, state, maker, change] of steps) {
                server.signedIn = signedIn;
                server.connection = state;
                yield* Effect.orDie(open().perform(maker, change));
              }
              server.connection = "fine";
              for (const maker of ["ann", "bob"]) {
                server.signedIn = maker;
                yield* open().send(maker);
                expect(server.cells(maker)).toEqual(
                  cellsAfter(
                    steps
                      .filter(([, , from]) => from === maker)
                      .map(([, , , change]) => change),
                  ),
                );
              }
            }),
          );
        },
      ),
    );
  });
});

describe("a change that the server refuses", () => {
  it("is told at once to who is there, and does not stay", async () => {
    await fc.assert(
      fc.asyncProperty(put, async (change) => {
        await withOutbox((open, server) =>
          Effect.gen(function* () {
            server.locked.add(change.cell);
            const failure = yield* Effect.orDie(
              Effect.flip(open().perform("ann", change)),
            );
            expect(failure).toEqual(new Refused({ why: change.cell }));
            expect(yield* open().list("ann")).toEqual([]);
          }),
        );
      }),
    );
  });

  it("waits with its reason, and stops no other", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(put),
        fc.subarray(["a", "b", "c"]),
        async (changes, locked) => {
          await withOutbox((open, server) =>
            Effect.gen(function* () {
              server.connection = "away";
              for (const change of changes) {
                yield* Effect.orDie(open().perform("ann", change));
              }
              server.connection = "fine";
              for (const cell of locked) server.locked.add(cell);
              const isRefused = ({ cell }: PutValue) => locked.includes(cell);
              expect(yield* open().send("ann")).toEqual(
                changes.filter((change) => !isRefused(change)),
              );
              const left = yield* open().list("ann");
              expect(
                left.map(({ change, refusal }) => ({ change, refusal })),
              ).toEqual(
                changes.filter(isRefused).map((change) => ({
                  change,
                  refusal: new Refused({ why: change.cell }),
                })),
              );

              // It is not tried again by itself, only when someone asks.
              server.locked.clear();
              server.asked.length = 0;
              const later = { cell: "later", value: 0 };
              yield* Effect.orDie(open().perform("ann", later));
              expect(server.asked).toEqual([later]);
              for (const { id } of left) yield* open().again(id);
              expect(yield* open().send("ann")).toEqual(
                changes.filter(isRefused),
              );
            }),
          );
        },
      ),
    );
  });

  it("stops no other when it can't even be sent", async () => {
    await fc.assert(
      fc.asyncProperty(put, put, async (one, other) => {
        fc.pre(one.cell !== other.cell);
        await withOutbox((open, server) =>
          Effect.gen(function* () {
            server.connection = "away";
            yield* Effect.orDie(open().perform("ann", one));
            yield* Effect.orDie(open().perform("ann", other));
            server.connection = "fine";
            server.broken.add(one.cell);
            expect(yield* open().send("ann")).toEqual([other]);
            const left = yield* open().list("ann");
            expect(
              left.map(({ change, refusal }) => ({ change, refusal })),
            ).toEqual([{ change: one, refusal: new ChangeFailed() }]);
          }),
        );
      }),
    );
  });

  it("is gone when it is given up", async () => {
    await fc.assert(
      fc.asyncProperty(put, put, async (one, other) => {
        await withOutbox((open, server) =>
          Effect.gen(function* () {
            server.connection = "away";
            yield* Effect.orDie(open().perform("ann", one));
            yield* Effect.orDie(open().perform("ann", other));
            const [first] = yield* open().list("ann");
            if (first) yield* open().drop(first.id);
            server.connection = "fine";
            expect(yield* open().send("ann")).toEqual([other]);
          }),
        );
      }),
    );
  });
});

describe("what an app keeps besides a change", () => {
  it("is there while the change waits, and goes with it", async () => {
    const step = fc.constantFrom("send", "drop", "again");
    await fc.assert(
      fc.asyncProperty(
        fc.array(put, { minLength: 1 }),
        fc.subarray(["a", "b", "c"]),
        fc.array(fc.tuple(step, fc.nat(), connection)),
        async (changes, locked, steps) => {
          const server = new Server();
          for (const cell of locked) server.locked.add(cell);
          const kept = new Set<PutValue["value"]>();
          await Effect.runPromise(
            Effect.gen(function* () {
              const store = Effect.succeed(yield* KeyValueStore);
              const outbox = Outbox.make({
                store,
                schema: Put,
                deliver: server.deliver,
                refusal: Refused,
                whoAsks: Effect.succeed("ann"),
                release: ({ value }) => Effect.sync(() => kept.delete(value)),
              });
              const isRight = Effect.map(outbox.list("ann"), (waiting) => {
                expect([...kept].sort()).toEqual(
                  waiting.map(({ change }) => change.value).sort(),
                );
              });
              server.connection = "away";
              for (const [value, { cell }] of changes.entries()) {
                kept.add(value);
                yield* Effect.orDie(outbox.perform("ann", { cell, value }));
              }
              yield* isRight;
              for (const [what, at, state] of steps) {
                server.connection = state;
                const waiting = yield* outbox.list("ann");
                const one = waiting[at % Math.max(waiting.length, 1)];
                if (what === "send") yield* outbox.send("ann");
                else if (one) yield* outbox[what](one.id);
                yield* isRight;
              }
            }).pipe(Effect.provide(layerMemory)),
          );
        },
      ),
    );
  });

  it("does not come back when it was given up on its way", async () => {
    await fc.assert(
      fc.asyncProperty(put, fc.boolean(), async (change, isRefused) => {
        await withOutbox((open, server) =>
          Effect.gen(function* () {
            server.connection = "away";
            yield* Effect.orDie(open().perform("ann", change));
            const [waiting] = yield* open().list("ann");
            server.connection = "fine";
            if (isRefused) server.locked.add(change.cell);
            yield* Effect.all(
              [open().send("ann"), open().drop(waiting?.id ?? "")],
              { concurrency: "unbounded" },
            );
            expect(yield* open().list("ann")).toEqual([]);
          }),
        );
      }),
    );
  });
});

describe("a device that keeps nothing", () => {
  it("still makes a change, or says that it did not", async () => {
    const broken = Effect.die("There is no storage.");
    const refusing = Effect.succeed(
      make({
        get: () => broken,
        getUint8Array: () => broken,
        set: () => broken,
        remove: () => broken,
        clear: broken,
        size: broken,
        keys: broken,
      }),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(broken, refusing),
        connection,
        put,
        async (store, state, change) => {
          const server = new Server();
          server.connection = state;
          const outbox = Outbox.make({
            store,
            schema: Put,
            deliver: server.deliver,
            refusal: Refused,
            whoAsks: Effect.sync(() => server.signedIn),
          });
          const outcome = await Effect.runPromise(
            Effect.match(outbox.perform("ann", change), {
              onFailure: ({ _tag }) => _tag,
              onSuccess: (value) => value,
            }),
          );
          expect(outcome).toBe(state === "fine" ? "sent" : "ChangeLost");
        },
      ),
    );
  });
});

describe("signing out", () => {
  it("counts and erases what waits of one person, and nothing else", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.tuple(owner, put)), async (made) => {
        await withOutbox((open, server, store) =>
          Effect.gen(function* () {
            server.connection = "away";
            for (const [maker, change] of made) {
              yield* Effect.orDie(open().perform(maker, change));
            }
            const of = (maker: string) =>
              made.filter(([from]) => from === maker).length;
            const ann = Outbox.ownedBy("ann", store);
            expect(yield* ann.count).toBe(of("ann"));
            yield* ann.forget;
            expect(yield* ann.count).toBe(0);
            expect(yield* Outbox.ownedBy("bob", store).count).toBe(of("bob"));
          }),
        );
      }),
    );
  });
});
