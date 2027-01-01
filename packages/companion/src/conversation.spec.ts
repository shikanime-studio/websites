import type { AssistantId } from "./messages";
import { NodeServices } from "@effect/platform-node";
import { Model, Tool } from "@shikanime-studio/harness";
import * as Conversation from "@shikanime-studio/harness/conversation";
import { Effect, Stream } from "effect";
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { start } from "./page";
import { secret, withCompanion } from "./testings/companion";

/** A whole ask of an app, done by an assistant on the same computer. */

/** A slider that writes down where it was put, and takes nothing negative. */
function slider() {
  const put: Array<unknown> = [];
  const tool: Tool.Tool = {
    ...{ name: "adjust_light", description: "Sets Light" },
    inputSchema: { type: "object", properties: {} },
    run: (input) =>
      JSON.stringify(input).includes("-")
        ? Effect.fail(new Tool.Refused({ message: "Too low" }))
        : Effect.sync(() => {
            put.push(input);
            return "Light is set";
          }),
  };
  return { put, tool };
}

const ask = (
  text: string,
  { port, tool, by }: { port: number; tool: Tool.Tool; by: AssistantId },
) =>
  Effect.gen(function* () {
    const talk = yield* Conversation.make({
      model: {
        start: start(by, { port, secret }).pipe(
          Effect.provide(layerWebSocketConstructorGlobal),
          Effect.mapError(
            ({ message }) => new Model.ModelFailed({ reason: "away", message }),
          ),
        ),
      },
      instructions: "Edit photos.",
      tools: [tool],
    });
    const events = yield* Stream.runCollect(talk.ask({ text, situation: "" }));
    return [...events];
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer));

describe("an ask that an assistant of the computer does", () => {
  it("uses the tools of the app, tells of each, and then answers", () =>
    withCompanion(["codex", "claude"], (port) =>
      Effect.promise(() =>
        fc.assert(
          fc.asyncProperty(
            fc.array(fc.integer({ min: -100, max: 100 }), { maxLength: 3 }),
            fc.constantFrom("codex" as const, "claude" as const),
            async (amounts, by) => {
              const { put, tool } = slider();
              const inputs = amounts.map((exposure) => ({ exposure }));
              const lines = inputs.map(
                (input) => `use adjust_light ${JSON.stringify(input)}`,
              );
              const events = await Effect.runPromise(
                ask([...lines, "say Done"].join("\n"), { port, tool, by }),
              );
              expect(put).toEqual(inputs.filter((one) => one.exposure >= 0));
              expect(
                events.flatMap((event) =>
                  event._tag === "Finished" ? [event.outcome] : [],
                ),
              ).toEqual(
                amounts.map((amount) => (amount < 0 ? "refused" : "done")),
              );
              expect(events.at(-1)).toMatchObject({
                ...{ _tag: "Said", text: "Done" },
              });
            },
          ),
          { numRuns: 8 },
        ),
      ),
    ));

  it("has the person sign in first, where that is allowed", () =>
    withCompanion(
      ["codex", "claude"],
      (port) =>
        Effect.gen(function* () {
          const { tool } = slider();
          const events = yield* ask("say Hi", { port, tool, by: "codex" });
          expect(events).toMatchObject([{ _tag: "Said", text: "Hi" }]);
          const failed = yield* Effect.flip(
            ask("say Hi", { port, tool, by: "claude" }),
          );
          expect(failed).toMatchObject({ reason: "signedOut" });
        }),
      { isSignedOut: true },
    ));
});
