import type { Event } from "./conversation";
import type { Call, Reply } from "./model";
import type { Tool } from "./tool";
import { Deferred, Effect, Exit, Fiber, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Conversation from "./conversation";
import { ModelFailed } from "./model";
import { scripted } from "./testings/model";
import { Refused } from "./tool";

const Names = ["light", "color", "grain"] as const;

const calls = fc.array(
  fc.record<Call>({
    tool: fc.constantFrom(...Names),
    input: fc.record({ amount: fc.integer({ min: -100, max: 100 }) }),
  }),
  { minLength: 1, maxLength: 3 },
);
const text = fc.string({ minLength: 1 });
/** Some rounds of work, and then an answer. */
const work = fc.record({
  rounds: fc.array(fc.record<Reply>({ text: fc.constant(""), calls }), {
    maxLength: 4,
  }),
  said: text,
});

/** Tools that write down what is asked of them, and refuse what is negative. */
function recorded() {
  const ran: Array<unknown> = [];
  const tools = Names.map((name): Tool => ({
    name,
    description: `Sets ${name}`,
    inputSchema: {
      type: "object",
      properties: { amount: { type: "number" } },
      required: ["amount"],
    },
    run: (input) =>
      Effect.suspend(() => {
        ran.push({ tool: name, input });
        return JSON.stringify(input).includes("-")
          ? Effect.fail(new Refused({ message: "Too low" }))
          : Effect.succeed(`${name} is set`);
      }),
  }));
  return { ran, tools };
}

const about = { instructions: "Edit photos.", situation: "light 0" };

const askOnce = (
  options: Pick<Conversation.Options, "model" | "tools" | "mostRounds">,
  asked: string,
) =>
  Effect.gen(function* () {
    const { instructions, situation } = about;
    const made = yield* Conversation.make({ ...options, instructions });
    const events = yield* made
      .ask({ text: asked, situation })
      .pipe(Stream.runCollect);
    return [...events];
  }).pipe(Effect.scoped);

const outcomes = (events: ReadonlyArray<Event>) =>
  events.flatMap((event) => (event._tag === "Finished" ? [event.outcome] : []));

describe("a conversation", () => {
  it("does what the model asks for, in order, and tells of it", () =>
    fc.assert(
      fc.asyncProperty(work, text, async ({ rounds, said }, asked) => {
        const { ran, tools } = recorded();
        const { model } = scripted([...rounds, { text: said, calls: [] }]);
        const events = await Effect.runPromise(
          askOnce({ model, tools }, asked),
        );
        const wanted = rounds.flatMap((round) => round.calls);
        expect(ran).toEqual(wanted);
        expect(
          events.flatMap((event) =>
            event._tag === "Called"
              ? [{ tool: event.tool, input: event.input }]
              : [],
          ),
        ).toEqual(wanted);
        expect(outcomes(events)).toEqual(
          wanted.map(({ input }) =>
            JSON.stringify(input).includes("-") ? "refused" : "done",
          ),
        );
        expect(events.at(-1)).toEqual({ _tag: "Said", text: said });
      }),
    ));

  it("tells the model what is asked, how things are and what came of it", () =>
    fc.assert(
      fc.asyncProperty(work, text, async ({ rounds, said }, asked) => {
        const { tools } = recorded();
        const { model, turns } = scripted([
          ...rounds,
          { text: said, calls: [] },
        ]);
        await Effect.runPromise(askOnce({ model, tools }, asked));
        for (const [at, turn] of turns.entries()) {
          expect(turn.instructions).toBe(about.instructions);
          expect(turn.tools.map(({ name }) => name)).toEqual([...Names]);
          expect(turn.messages[0]).toEqual({
            _tag: "Asked",
            text: `${about.situation}\n\n${asked}`,
          });
          expect(
            turn.messages.filter(({ _tag }) => _tag === "Answered"),
          ).toHaveLength(
            rounds.slice(0, at).flatMap((round) => round.calls).length,
          );
        }
      }),
    ));

  it("never asks the model more often than it may", () =>
    fc.assert(
      fc.asyncProperty(
        calls,
        fc.integer({ min: 1, max: 5 }),
        async (all, most) => {
          const { tools } = recorded();
          const again: Reply = { text: "", calls: all };
          const { model, turns } = scripted([
            ...[again, again, again, again, again, again],
          ]);
          const events = await Effect.runPromise(
            askOnce({ model, tools, mostRounds: most }, "More"),
          );
          expect(turns).toHaveLength(most);
          expect(events.at(-1)).toEqual({ _tag: "CutShort" });
        },
      ),
    ));

  it("fails with the reason that the model failed with", () =>
    fc.assert(
      fc.asyncProperty(
        fc.constantFrom("missing", "tooLong", "unreadable", "broken"),
        text,
        async (reason, message) => {
          const { tools } = recorded();
          const failure = new ModelFailed({ reason, message });
          const { model } = scripted([() => Effect.fail(failure)]);
          const failed = await Effect.runPromise(
            Effect.flip(askOnce({ model, tools }, "Brighter")),
          );
          expect(failed.reason).toBe(reason);
          expect(failed.message).toContain(message);
        },
      ),
    ));

  it("remembers the asks before, but only the last ones", () =>
    fc.assert(
      fc.asyncProperty(
        fc.array(text, { minLength: 1, maxLength: 6 }),
        fc.integer({ min: 1, max: 4 }),
        async (asks, remembers) => {
          const { model, turns } = scripted([]);
          await Effect.runPromise(
            Effect.gen(function* () {
              const { instructions } = about;
              const { ask } = yield* Conversation.make({
                ...{ model, instructions, tools: [], remembers },
              });
              for (const asked of asks) {
                yield* Stream.runDrain(ask({ text: asked, situation: "-" }));
              }
            }).pipe(Effect.scoped),
          );
          expect(
            turns
              .at(-1)
              ?.messages.flatMap((message) =>
                message._tag === "Asked" ? [message.text] : [],
              ),
          ).toEqual(asks.slice(-remembers).map((asked) => `-\n\n${asked}`));
        },
      ),
    ));

  it("stops the model when nobody listens, and can be asked again", async () => {
    const { ran, tools } = recorded();
    const [events, stopped] = await Effect.runPromise(
      Effect.gen(function* () {
        const started = yield* Deferred.make<void>();
        const gone = yield* Deferred.make<void>();
        const { model } = scripted([
          () =>
            Deferred.succeed(started, undefined).pipe(
              Effect.andThen(Effect.never),
              Effect.onInterrupt(() => Deferred.succeed(gone, undefined)),
            ),
          { text: "", calls: [{ tool: "light", input: { amount: 1 } }] },
          { text: "Brighter.", calls: [] },
        ]);
        const { instructions, situation } = about;
        const { ask } = yield* Conversation.make({
          ...{ model, instructions, tools },
        });
        const first = yield* Effect.forkChild(
          Stream.runDrain(ask({ text: "Darker", situation })),
        );
        yield* Deferred.await(started);
        yield* Fiber.interrupt(first);
        const ended = yield* Effect.exit(Deferred.await(gone));
        const all = yield* Stream.runCollect(
          ask({ text: "Brighter", situation }),
        );
        return [[...all], ended] as const;
      }).pipe(Effect.scoped),
    );
    expect(Exit.isSuccess(stopped)).toBe(true);
    expect(ran).toEqual([{ tool: "light", input: { amount: 1 } }]);
    expect(events.at(-1)).toEqual({ _tag: "Said", text: "Brighter." });
  });
});
