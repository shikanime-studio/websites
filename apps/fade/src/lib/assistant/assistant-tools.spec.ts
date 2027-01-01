// @vitest-environment node
import type { AssistantTool } from "./assistant-tools";
import { toolNames } from "@shikanime-studio/mcp/fade";
import { Effect, Layer, Option, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { EditsStore } from "../edits/edits-store";
import { addedAtom, assistantToolsAtom } from "../plugins/plugin-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { answerAssistant, ownAssistantTools } from "./assistant";
import { assistantSwitch, ownAssistantToolsAtom } from "./assistant-tools";

const store = Layer.succeed(EditsStore, {
  savedElsewhere: Stream.empty,
  greet: () => Effect.void,
  keys: Effect.succeed(new Set<string>()),
  remove: () => Effect.void,
  load: () => Effect.succeed(Option.none()),
  save: () => Effect.void,
});

/** Tools that answer with who asked, and what. */
const tools = fc
  .uniqueArray(
    fc.record({
      order: fc.nat(100),
      edits: fc.boolean(),
      isAlwaysOn: fc.boolean(),
      isOff: fc.boolean(),
    }),
    { selector: ({ order }) => order, minLength: 1, maxLength: 6 },
  )
  .map((all) =>
    all.map(({ isOff, ...rest }) => {
      const tool: AssistantTool = {
        ...rest,
        ...{ id: `tool${String(rest.order)}`, label: "assistant" },
        answer: (input, _, by) => Effect.succeed({ value: { input, by } }),
      };
      return { tool, isOff };
    }),
  );

describe("ownAssistantTools", () => {
  it("has each that the assistant is told of, and one to begin with", () => {
    expect(ownAssistantTools.map(({ id }) => id)).toEqual(toolNames);
    expect(ownAssistantTools.some(({ isAlwaysOn }) => isAlwaysOn)).toBe(true);
  });
});

describe("answerAssistant", () => {
  it("answers with a tool exactly when it is on and may be used", async () => {
    await fc.assert(
      fc.asyncProperty(
        tools,
        fc.boolean(),
        fc.jsonValue(),
        async (all, canEdit, input) => {
          const registry = makeRegistry();
          const stop = registry.mount(assistantToolsAtom);
          registry.set(
            ownAssistantToolsAtom,
            all.map(({ tool }) => tool),
          );
          for (const { tool, isOff } of all) {
            const id = assistantSwitch(tool);
            registry.set(switchPluginAtom, { id, isOn: !isOff });
          }
          const isOn = ({ tool, isOff }: (typeof all)[number]) =>
            tool.isAlwaysOn || !isOff;
          const check = async () => {
            for (const one of all) {
              const { id, edits } = one.tool;
              const reply = await answerAssistant(
                { tool: id, input, by: "Tester" },
                registry,
                canEdit,
              ).pipe(Effect.provide(store), Effect.runPromise);
              expect(reply).toEqual(
                isOn(one) && (canEdit || !edits)
                  ? { _tag: "answer", value: { input, by: "Tester" } }
                  : {
                      _tag: "failure",
                      message: expect.stringContaining(
                        isOn(one) ? "look only" : `switched ${id} off`,
                      ),
                    },
              );
            }
          };
          await check();
          const on = all
            .filter(isOn)
            .map(({ tool }) => tool)
            .sort((a, b) => a.order - b.order);
          await expect
            .poll(
              () =>
                AsyncResult.getOrElse(registry.get(addedAtom), () => null)
                  ?.assistantTools,
              { interval: 1 },
            )
            .toEqual(on);
          await check();
          stop();
          registry.dispose();
        },
      ),
      { numRuns: 30 },
    );
  });
});
