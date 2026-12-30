// @vitest-environment node
import type { SentFile } from "@shikanime-studio/sdk/transfer";
import type { SortieKind, SortieStatus } from "../../schema";
import type { Permission } from "./transfert";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import {
  NotConnected,
  TransfertAway,
} from "@shikanime-studio/sorties-sdk/contract";
import { Cause, Effect, Exit, Layer } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { Database } from "../database";
import { openDatabase } from "../database-fixture";
import { Teller } from "../news/news";
import { wallTime } from "../planner/zone";
import {
  fillDelivery,
  finishDelivery,
  listDeliveries,
  removeDelivery,
  startDelivery,
} from "./delivery";
import { Transfert } from "./transfert";

const TOKEN = "0123456789abcdef01234567";
const NOW = Date.parse("2026-06-01T08:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;

type Files = ReadonlyArray<(typeof SentFile)["Type"]>;
const files = fc.array(
  fc.record({
    name: fc.string({ minLength: 1, maxLength: 20 }),
    size: fc.integer({ min: 1, max: 1_000_000 }),
  }),
  { minLength: 1, maxLength: 6 },
);

/** Everyone there is: the first four are on the shoot. */
const people = ["photographer", "client", "cast", "guest", "stranger"] as const;
type Name = (typeof people)[number];
const member = fc.constantFrom<Name>("photographer", "client", "cast", "guest");
const others = fc.constantFrom<Name>("client", "cast", "guest", "stranger");

/** Transfert as an app sees it: what it holds, and who for. */
class Held {
  readonly transfers = new Map<
    string,
    { userId: string; title: string; files: Files; filled: Set<number> }
  >();
  isAway = false;
  isRefused = false;

  readonly layer = Layer.succeed(Transfert, {
    open: ({ userId }: Permission, { title, files }) =>
      Effect.map(this.check, () => {
        const id = String(this.transfers.size).padStart(20, "0");
        this.transfers.set(id, { userId, title, files, filled: new Set() });
        return { id, expiresAt: NOW + WEEK, uploadKey: "", arrived: [] };
      }),
    fill: (_: Permission, { transfer, position }) =>
      Effect.map(this.check, () => {
        this.transfers.get(transfer)?.filled.add(position);
      }),
    revoke: (_: Permission, transfer: string) =>
      Effect.map(this.check, () => {
        this.transfers.delete(transfer);
      }),
  });

  private readonly check = Effect.suspend(
    (): Effect.Effect<void, NotConnected | TransfertAway> =>
      this.isRefused
        ? Effect.fail(new NotConnected())
        : this.isAway
          ? Effect.fail(new TransfertAway({ cause: "away" }))
          : Effect.void,
  );
}

/** A sortie of `photographer` for `client`. Everyone may use Transfert. */
async function sortieOf({
  isConnected = true,
  kind = "shoot",
  status = "completed",
  startsLocal = null,
}: {
  isConnected?: boolean;
  kind?: SortieKind;
  status?: SortieStatus;
  startsLocal?: string | null;
} = {}) {
  const db = openDatabase();
  const now = new Date(NOW);
  const dates = { createdAt: now, updatedAt: now };
  for (const id of people) {
    await db.insert(schema.users).values({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      ...dates,
    });
  }
  for (const id of isConnected ? people : []) {
    await db.insert(schema.accounts).values({
      id: `permission-${id}`,
      accountId: id,
      providerId: accessProviderOf("transfert"),
      userId: id,
      ...dates,
    });
  }
  await db.insert(schema.sorties).values({
    id: "1",
    title: "Shrine",
    kind,
    status,
    startsLocal,
    timezone: "Europe/Paris",
    ledBy: "photographer",
    requestedBy: "client",
    shareToken: TOKEN,
    ...dates,
  });
  await db.insert(schema.sortieCast).values({
    sortieId: "1",
    userId: "cast",
    role: "cosplayer",
    displayName: "cast",
    createdAt: now,
  });
  await db
    .insert(schema.sortieAttendees)
    .values({ sortieId: "1", userId: "guest", createdAt: now });

  const held = new Held();
  const told: string[][] = [];
  const run = <A, E>(
    effect: Effect.Effect<A, E, Database | Teller | Transfert>,
    when = NOW,
  ) =>
    Effect.runPromiseExit(
      Effect.gen(function* () {
        yield* TestClock.setTime(when);
        return yield* effect;
      }).pipe(
        Effect.provide(
          Layer.mergeAll(
            Layer.succeed(Database, db),
            Layer.succeed(Teller, (to, { key }) =>
              Effect.sync(() => {
                told.push(...to.map((who) => [key, who]));
              }),
            ),
            held.layer,
            TestClock.layer(),
          ),
        ),
      ),
    );
  const ok = async <A, E>(
    effect: Effect.Effect<A, E, Database | Teller | Transfert>,
    when?: number,
  ) => {
    const exit = await run(effect, when);
    if (Exit.isFailure(exit)) throw Cause.squash(exit.cause);
    return exit.value;
  };
  const refused = async <A, E>(
    effect: Effect.Effect<A, E, Database | Teller | Transfert>,
  ) => {
    const exit = await run(effect);
    return Exit.isFailure(exit) ? Cause.squash(exit.cause) : null;
  };
  const list = (who: Name, when?: number) =>
    ok(listDeliveries(who, TOKEN), when);
  const start = async (sent: Files, who: Name = "photographer") =>
    (await ok(startDelivery(who, TOKEN, sent))).id;
  const send = async (sent: Files, who: Name = "photographer") => {
    const id = await start(sent, who);
    await ok(finishDelivery(who, id));
    return id;
  };
  return { db, held, list, ok, refused, send, start, told };
}

const contentsOf = (position: number) => ({
  position,
  size: 1,
  body: new ReadableStream<Uint8Array>(),
});
const NotAllowed = { _tag: "NotAllowed" };
const few = { numRuns: 25 };

describe("the files of a shoot", () => {
  it("are sent in the photographer's name, under the shoot's", async () => {
    await fc.assert(
      fc.asyncProperty(files, async (sent) => {
        const { held, list, ok, start } = await sortieOf();
        const id = await start(sent);
        for (const position of sent.keys()) {
          await ok(fillDelivery("photographer", id, contentsOf(position)));
        }
        expect([...held.transfers.values()]).toEqual([
          {
            userId: "photographer",
            title: "Shrine",
            files: sent,
            filled: new Set(sent.keys()),
          },
        ]);
        const { deliveries } = await list("photographer");
        expect(deliveries).toMatchObject([
          {
            fileCount: sent.length,
            size: sent.reduce((sum, { size }) => sum + size, 0),
            isMine: true,
          },
        ]);
      }),
      few,
    );
  });

  it("are seen by the people on it once all are sent, and by nobody else", async () => {
    await fc.assert(
      fc.asyncProperty(files, async (sent) => {
        const { list, ok, refused, start } = await sortieOf();
        const id = await start(sent);
        for (const who of ["client", "cast", "guest"] as const) {
          expect((await list(who)).deliveries).toEqual([]);
        }
        await ok(finishDelivery("photographer", id));
        for (const who of [
          "photographer",
          "client",
          "cast",
          "guest",
        ] as const) {
          const { canSend, deliveries } = await list(who);
          expect(canSend).toBe(who === "photographer");
          expect(deliveries).toMatchObject([{ id, isReady: true }]);
        }
        expect(await refused(listDeliveries("stranger", TOKEN))).toMatchObject(
          NotAllowed,
        );
      }),
      few,
    );
  });

  it("are the photographer's alone to change", async () => {
    await fc.assert(
      fc.asyncProperty(others, files, async (who, sent) => {
        const { held, refused, start } = await sortieOf();
        const id = await start(sent);
        for (const refusal of [
          await refused(startDelivery(who, TOKEN, sent)),
          await refused(fillDelivery(who, id, contentsOf(0))),
          await refused(finishDelivery(who, id)),
          await refused(removeDelivery(who, id)),
        ]) {
          expect(refusal).toMatchObject(NotAllowed);
        }
        expect(held.transfers.size).toBe(1);
      }),
      few,
    );
  });

  it("stay as they were once they are shown", async () => {
    await fc.assert(
      fc.asyncProperty(files, fc.nat(20), async (sent, position) => {
        const { refused, send, start } = await sortieOf();
        const done = await send(sent);
        const fill = (id: string, at: number) =>
          refused(fillDelivery("photographer", id, contentsOf(at)));
        expect(await fill(done, position % sent.length)).toMatchObject(
          NotAllowed,
        );
        const open = await start(sent);
        expect(await fill(open, sent.length + position)).toMatchObject(
          NotAllowed,
        );
      }),
      few,
    );
  });

  it("say when they end, and can still be taken off the list", async () => {
    await fc.assert(
      fc.asyncProperty(
        files,
        fc.integer({ min: 0, max: WEEK }),
        async (sent, passed) => {
          const { held, list, ok, send } = await sortieOf();
          const id = await send(sent);
          const isExpired = (await list("client", NOW + passed)).deliveries[0]
            ?.isExpired;
          expect(isExpired).toBe(passed >= WEEK);
          // Transfert has nothing left to take back, so it isn't needed.
          held.isAway = true;
          await ok(removeDelivery("photographer", id), NOW + WEEK);
          expect((await list("client")).deliveries).toEqual([]);
        },
      ),
      few,
    );
  });
});

describe("the others on a sortie", () => {
  it("hear once of each delivery, and the first marks a shoot ready", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom<SortieStatus>(
          "requested",
          "accepted",
          "scheduled",
          "completed",
          "delivered",
        ),
        fc.constantFrom<SortieKind>("shoot", "outing"),
        fc.array(files, { minLength: 1, maxLength: 3 }),
        fc.integer({ min: -5, max: 5 }),
        async (status, kind, sent, days) => {
          const { db, ok, send, told } = await sortieOf({
            kind,
            status,
            startsLocal: wallTime(NOW + days * DAY, "Europe/Paris").slice(
              0,
              10,
            ),
          });
          for (const each of sent) {
            const id = await send(each);
            await ok(finishDelivery("photographer", id));
          }
          expect(told).toEqual(
            sent.flatMap(() =>
              ["client", "cast", "guest"].map((who) => ["files/1", who]),
            ),
          );
          const [sortie] = await db.select().from(schema.sorties);
          expect(sortie?.deliveryReadyAt !== null).toBe(
            kind === "shoot" && status !== "requested" && days <= 0,
          );
          expect(sortie?.status).toBe(status);
        },
      ),
      few,
    );
  });
});

describe("the folder of a sortie from before", () => {
  it("is named to the people on it, and to nobody else", async () => {
    await fc.assert(
      fc.asyncProperty(member, fc.uuid(), async (who, projectId) => {
        const { db, list, refused } = await sortieOf();
        expect((await list(who)).folder).toBeNull();
        await db.insert(schema.sortieProjects).values({
          sortieId: "1",
          projectId,
          createdBy: "photographer",
          createdAt: new Date(NOW),
        });
        expect((await list(who)).folder).toBe(projectId);
        expect(await refused(listDeliveries("stranger", TOKEN))).toMatchObject(
          NotAllowed,
        );
      }),
      few,
    );
  });
});

describe("the files of an outing", () => {
  it("come from anyone on it, and are theirs to take back", async () => {
    await fc.assert(
      fc.asyncProperty(member, member, files, async (who, other, sent) => {
        fc.pre(who !== other);
        const { held, list, ok, refused, send } = await sortieOf({
          kind: "outing",
        });
        const id = await send(sent, who);
        const [transfer] = held.transfers.values();
        expect(transfer?.userId).toBe(who);
        expect(await list(other)).toMatchObject({
          canSend: true,
          deliveries: [{ id, isMine: false, sender: who }],
        });
        expect(await refused(removeDelivery(other, id))).toMatchObject(
          NotAllowed,
        );
        expect(
          await refused(startDelivery("stranger", TOKEN, sent)),
        ).toMatchObject(NotAllowed);
        await ok(removeDelivery(who, id));
        expect((await list(other)).deliveries).toEqual([]);
      }),
      few,
    );
  });
});

describe("when Transfert can't be used", () => {
  it("nothing is sent before it is allowed, or after it no longer is", async () => {
    await fc.assert(
      fc.asyncProperty(files, async (sent) => {
        const without = await sortieOf({ isConnected: false });
        expect(await without.list("photographer")).toMatchObject({
          canSend: true,
          isConnected: false,
        });
        const start = startDelivery("photographer", TOKEN, sent);
        expect(await without.refused(start)).toBeInstanceOf(NotConnected);

        const { held, list, refused, send } = await sortieOf();
        const id = await send(sent);
        held.isRefused = true;
        expect(await refused(start)).toBeInstanceOf(NotConnected);
        expect(
          await refused(removeDelivery("photographer", id)),
        ).toBeInstanceOf(NotConnected);
        expect((await list("client")).deliveries).toHaveLength(1);
      }),
      few,
    );
  });

  it("files that could not be taken back stay on the list", async () => {
    await fc.assert(
      fc.asyncProperty(files, async (sent) => {
        const { held, list, ok, refused, send } = await sortieOf();
        const id = await send(sent);
        held.isAway = true;
        const remove = removeDelivery("photographer", id);
        expect(await refused(remove)).toBeInstanceOf(TransfertAway);
        expect((await list("client")).deliveries).toHaveLength(1);
        held.isAway = false;
        await ok(remove);
        expect((await list("client")).deliveries).toEqual([]);
        expect(held.transfers.size).toBe(0);
      }),
      few,
    );
  });
});
