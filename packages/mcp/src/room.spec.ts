import type { ToBridge, ToldTool, ToPage } from "./messages";
import type { Request } from "./page";
import type { RoomSocket } from "./room";
import { Effect, Exit, Fiber, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hereText, ToBridgeSchema, ToPageSchema } from "./messages";
import { makeRoom } from "./room";
import { toldTools } from "./testings/told-tools";

const read = Schema.decodeSync(Schema.fromJsonString(ToPageSchema));
const write = Schema.encodeSync(Schema.fromJsonString(ToBridgeSchema));

/** A tab, and the sockets that the platform holds for a room. */
function openRoom(wait = "1 second" as const) {
  const open: Tab[] = [];
  const told: Array<readonly ToldTool[]> = [];
  class Tab implements RoomSocket {
    readonly heard: ToPage[] = [];
    send(text: string) {
      if (!open.includes(this)) throw new Error("It is closed.");
      this.heard.push(read(text));
    }
    close() {
      open.splice(open.indexOf(this), 1);
    }
  }
  const room = makeRoom<Tab>({
    ...{ app: "fade", wait, tabs: () => open },
    onTold: (tools) => Effect.sync(() => void told.push(tools)),
  });
  const join = Effect.fnUntraced(function* () {
    const tab = new Tab();
    open.push(tab);
    yield* room.join(tab);
    return tab;
  });
  const say = (tab: Tab, message: ToBridge) => room.hear(tab, write(message));
  const calls = (tab: Tab) =>
    tab.heard.flatMap((message) => (message._tag === "call" ? [message] : []));
  return { room, join, say, calls, open, told };
}

const request: Request = { tool: "view_photo", input: {}, by: "Claude" };
const requests = fc.array(
  fc.record({ tool: fc.string(), input: fc.jsonValue(), by: fc.string() }),
  { minLength: 1, maxLength: 8 },
);
/** Which of those that still wait is answered next. */
const orders = fc.array(fc.nat(), { minLength: 8, maxLength: 8 });

describe("a room", () => {
  it("gives each question its own answer, in whatever order they come", async () => {
    await fc.assert(
      fc.asyncProperty(requests, orders, (asked, order) =>
        Effect.gen(function* () {
          const { room, join, say, calls } = openRoom();
          const tab = yield* join();
          const waiting = yield* Effect.forEach(asked, (one) =>
            Effect.forkChild(room.ask(one), { startImmediately: true }),
          );
          const open = calls(tab);
          expect(open.map(({ tool, by }) => ({ tool, by }))).toEqual(
            asked.map(({ tool, by }) => ({ tool, by })),
          );
          for (const next of order.slice(0, asked.length)) {
            for (const { id, input } of open.splice(next % open.length, 1)) {
              yield* say(tab, { _tag: "answer", id, value: input });
            }
          }
          const answers = yield* Effect.forEach(waiting, Fiber.join);
          expect(JSON.stringify(answers.map(({ value }) => value))).toBe(
            JSON.stringify(asked.map(({ input }) => input)),
          );
        }).pipe(Effect.runPromise),
      ),
      { numRuns: 50 },
    );
  });

  it("asks the tab that came last, and has the others leave", () =>
    Effect.gen(function* () {
      const { room, join, say, calls, open } = openRoom();
      const first = yield* join();
      const second = yield* join();
      expect(first.heard).toEqual([{ _tag: "replaced" }]);
      expect(open).toEqual([second]);
      const waiting = yield* Effect.forkChild(room.ask(request), {
        startImmediately: true,
      });
      const [call] = calls(second);
      // The one that left can't answer in its place.
      const id = call!.id;
      yield* say(first, { _tag: "answer", id, value: "first" });
      yield* say(second, { _tag: "answer", id, value: "second" });
      expect((yield* Fiber.join(waiting)).value).toBe("second");
    }).pipe(Effect.runPromise));

  it("says so when nobody is there, leaves, refuses or takes too long", () =>
    Effect.gen(function* () {
      const { room, join, say, calls } = openRoom();
      const askNow = () =>
        Effect.forkChild(Effect.flip(room.ask(request)), {
          startImmediately: true,
        });
      expect(yield* Fiber.join(yield* askNow())).toMatchObject({
        _tag: "PageAway",
      });
      const tab = yield* join();
      const left = yield* askNow();
      yield* room.leave(tab);
      expect((yield* Fiber.join(left))._tag).toBe("PageAway");
      const refused = yield* askNow();
      const id = calls(tab).at(-1)!.id;
      yield* say(tab, { _tag: "failure", id, message: "No folder." });
      expect(yield* Fiber.join(refused)).toMatchObject({
        message: "No folder.",
      });
      const slow = yield* askNow();
      expect(yield* Fiber.join(slow)).toMatchObject({
        message: "Fade took too long to answer.",
      });
    }).pipe(Effect.runPromise));

  it("keeps what the tab adds, and minds no noise", async () => {
    await fc.assert(
      fc.asyncProperty(toldTools, fc.string(), (tools, noise) =>
        Effect.gen(function* () {
          const { room, join, say, told } = openRoom();
          const tab = yield* join();
          yield* say(tab, { _tag: "tools", tools });
          const exit = yield* Effect.exit(
            Effect.andThen(room.hear(tab, noise), room.hear(tab, hereText)),
          );
          expect(Exit.isSuccess(exit)).toBe(true);
          expect(told).toEqual([tools]);
        }).pipe(Effect.runPromise),
      ),
    );
  });
});
