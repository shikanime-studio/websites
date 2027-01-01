// @vitest-environment node
import { Equal } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { registryWithTools } from "../../testings/assistant";
import { memoryPlace } from "../../testings/place";
import { moduleToolId } from "../assistant/module-tools";
import { layersIn } from "../edits/edit-graph";
import { editSessionAtom } from "../edits/edit-session";
import { commit, shownVersion, systemStamp } from "../edits/edits";
import { activeEditsAtom, editActionAtom } from "../edits/edits-atoms";
import { findPlugin, plugins } from "../plugins/plugins";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { lookOfPhoto } from "../presets/look-of-photo";
import { openPlaceAtom } from "../ui-atoms";
import { answeringSwitch } from "./answering";
import { askAtom, chatAtom, newChatAtom } from "./ask-atoms";
import { askable } from "./ask-words";
import { conversationAtom } from "./conversation-atom";
import { BrowserId } from "./own-answering";
import { inputOf } from "./step-input";
import { canUndoAtom, undoAtom } from "./undo-atoms";

/** Enough of a JPEG to be told by its first bytes. */
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0]);

interface Move {
  readonly tool: string;
  readonly module: string;
  readonly param: string;
  readonly value: number;
}

/** A slider, and somewhere on it or past its ends. */
const move: fc.Arbitrary<Move> = fc
  .constantFrom(...askable(plugins))
  .chain((module) =>
    fc
      .constantFrom(...Object.entries(module.params))
      .chain(([param, { min, max, step }]) =>
        fc
          .oneof(
            fc.double({ min: min - 0.2, max: max + 0.2, noNaN: true }),
            fc.integer({ min: -1, max: 1 }).map((at) => min + (at + 1) * step),
          )
          .map((value): Move => ({
            ...{
              tool: moduleToolId(module),
              module: module.id,
              param,
              value: value + 0,
            },
          })),
      ),
  );
const moves = fc.array(move, { minLength: 1, maxLength: 4 });

/** What the browser has for a model: it does these moves, one by one. */
function browser(script: ReadonlyArray<Move>, onAnswer = (_: number) => {}) {
  let round = 0;
  const prompt = () => {
    const next = script[round];
    onAnswer(round);
    round += 1;
    const calls = next
      ? [{ tool: next.tool, input: { [next.param]: next.value } }]
      : [];
    return Promise.resolve(
      JSON.stringify({ calls, say: next ? "" : "There." }),
    );
  };
  vi.stubGlobal("LanguageModel", {
    availability: () => Promise.resolve("available"),
    create: () => Promise.resolve({ prompt, destroy: () => {} }),
  });
}

/** Many tests at once leave little of the processor for each. */
const Patience = 20_000;

async function openPhoto() {
  // A photo that is left is saved, and node has no page to leave.
  vi.stubGlobal("window", new EventTarget());
  const registry = registryWithTools();
  registry.set(openPlaceAtom, await memoryPlace([["a.jpg", jpeg]]));
  registry.mount(editSessionAtom);
  registry.mount(conversationAtom("en"));
  registry.mount(askAtom);
  await vi.waitFor(
    () => expect(registry.get(activeEditsAtom)).not.toBeNull(),
    Patience,
  );
  const edits = () => registry.get(activeEditsAtom)!.edits;
  const ask = async (text: string) => {
    registry.set(askAtom, { text, added: [], language: "en" });
    return await vi.waitFor(() => {
      const last = registry.get(chatAtom).at(-1);
      if (last?._tag !== "Ended") throw new Error("It did not end");
      return last;
    }, Patience);
  };
  const canUndo = (id: string) => {
    registry.mount(canUndoAtom(id));
    return AsyncResult.getOrThrow(registry.get(canUndoAtom(id)));
  };
  return { registry, edits, ask, canUndo };
}

const specOf = ({ module, param }: Move) => findPlugin(module)!.params[param]!;
const isWithin = (move: Move) =>
  move.value >= specOf(move).min && move.value <= specOf(move).max;
const isBetween = (move: Move) =>
  specOf(move).step === 1 && !Number.isInteger(move.value);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("an ask", { timeout: 60_000 }, () => {
  it("never takes a slider past its ends, and tells what it did", () =>
    fc.assert(
      fc.asyncProperty(moves, async (script) => {
        browser(script);
        const { edits, ask } = await openPhoto();
        const asked = await ask("Nicer");
        // A photo has one crop and one lens, and all else has a step for each thing.
        const modules: Record<string, Record<string, number>> = {};
        for (const layer of layersIn(edits().draft)) {
          for (const [id, settings] of Object.entries(layer.modules)) {
            modules[id] = { ...modules[id], ...settings };
          }
        }
        for (const [id, settings] of Object.entries(modules)) {
          const { params } = findPlugin(id)!;
          for (const [param, value] of Object.entries(settings)) {
            expect(value).toBeGreaterThanOrEqual(params[param]!.min);
            expect(value).toBeLessThanOrEqual(params[param]!.max);
          }
        }
        expect(asked).toMatchObject({ text: "Nicer", ending: "done" });
        expect(asked.parts.at(-1)).toMatchObject({
          ...{ _tag: "Words", text: "There." },
        });
        const steps = asked.parts
          .filter((part) => part._tag === "Step")
          .map((step) => ({ ...step, ...inputOf(step.input) }));
        expect(steps.map(({ tool }) => tool)).toEqual(
          script.map(({ tool }) => tool),
        );
        for (const [at, { state, sliders }] of steps.entries()) {
          const one = script[at]!;
          // Between the ends of a switch it may take one of them, or refuse.
          if (isBetween(one)) {
            expect(Object.values(sliders).every(Number.isInteger)).toBe(
              state === "done",
            );
            continue;
          }
          expect(state).toBe(isWithin(one) ? "done" : "refused");
          expect(sliders).toEqual({ [one.param]: one.value });
        }
        // What the steps say is where the sliders are now.
        const last = new Map(
          steps
            .filter(({ state }) => state === "done")
            .flatMap(({ tool, sliders }) =>
              Object.entries(sliders).map(
                ([param, value]) => [`${tool}.${param}`, value] as const,
              ),
            ),
        );
        for (const [name, value] of last) {
          const [tool = "", param = ""] = name.split(".");
          const module = tool.replace("adjust_", "");
          const now =
            modules[module]?.[param] ??
            findPlugin(module)!.params[param]!.default;
          // -0 is 0 to everyone else.
          expect(now + 0).toBe(value + 0);
        }
      }),
      { numRuns: 25 },
    ));

  it("is undone as a whole, back to just what was there", () =>
    fc.assert(
      fc.asyncProperty(moves, move, async (script, own) => {
        const { registry, edits, ask, canUndo } = await openPhoto();
        if (isWithin(own) && !isBetween(own)) {
          const { module, param, value } = own;
          registry.set(editActionAtom, {
            ...{ _tag: "adjust", layer: "global" },
            ...{ module, param, value },
          });
        }
        const before = edits().draft;
        browser(script);
        const { id } = await ask("Nicer");
        const isSame = Equal.equals(edits().draft, before);
        expect(canUndo(id)).toBe(!isSame);
        registry.mount(undoAtom(id));
        registry.set(undoAtom(id), undefined);
        await vi.waitFor(() => expect(edits().draft).toEqual(before), Patience);
        expect(canUndo(id)).toBe(false);
      }),
      {
        numRuns: 25,
        // A slider that goes up and back leaves nothing to undo.
        examples: [
          [
            [0.01, 0].map((value) => ({
              ...{ tool: "adjust_sharpen", module: "sharpen" },
              ...{ param: "masking", value },
            })),
            {
              ...{ tool: "adjust_sharpen", module: "sharpen" },
              ...{ param: "masking", value: -1 },
            },
          ],
        ],
      },
    ));

  it("stops as soon as the person edits the photo, and keeps that edit", () =>
    fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 3 }),
        fc.integer({ min: 10, max: 400 }).map((cents) => cents / 100),
        async (at, value) => {
          let editByHand = () => {};
          const others = ["temperature", "tint", "vibrance", "hue"];
          browser(
            others.map((param) => ({
              ...{ tool: "adjust_color", module: "color", param, value: 0.1 },
            })),
            (round) => {
              if (round === at) editByHand();
            },
          );
          const { registry, edits, ask, canUndo } = await openPhoto();
          editByHand = () => {
            registry.set(editActionAtom, {
              ...{ _tag: "adjust", layer: "global" },
              ...{ module: "light", param: "exposure", value },
            });
            // At rest for long enough, it becomes a version.
            registry.update(activeEditsAtom, (active) => ({
              ...active!,
              edits: commit(active!.edits, systemStamp),
            }));
          };
          const asked = await ask("Nicer");
          expect(asked).toMatchObject({ ending: "overtaken" });
          const { light, color = {} } = lookOfPhoto(edits().draft);
          expect(light).toEqual({ exposure: value });
          expect(Object.keys(color)).toHaveLength(at);
          expect(canUndo(asked.id)).toBe(false);
          expect(shownVersion(edits()).author).toBeUndefined();
        },
      ),
      { numRuns: 12 },
    ));

  it("ends at once when the one that answers is switched off", () =>
    fc.assert(
      fc.asyncProperty(fc.integer({ min: 0, max: 3 }), async (at) => {
        let switchOff = () => {};
        const params = ["temperature", "tint", "vibrance", "hue"];
        browser(
          params.map((param) => ({
            ...{ tool: "adjust_color", module: "color", param, value: 0.1 },
          })),
          (round) => {
            if (round === at) switchOff();
          },
        );
        const { registry, edits, ask } = await openPhoto();
        switchOff = () =>
          registry.set(switchPluginAtom, {
            ...{ id: answeringSwitch(BrowserId), isOn: false },
          });
        const asked = await ask("Nicer");
        expect(asked).toMatchObject({ ending: "missing" });
        // Nothing that it still says does anything.
        await new Promise((go) => setTimeout(go, 50));
        const { color = {} } = lookOfPhoto(edits().draft);
        expect(Object.keys(color)).toHaveLength(at);
      }),
      { numRuns: 8 },
    ));

  it("goes on with what was said, until a new chat", async () => {
    browser([]);
    const { registry, ask } = await openPhoto();
    const first = await ask("Nicer");
    const second = await ask("Warmer");
    expect(second.talk).toBe(first.talk);
    expect(registry.get(chatAtom)).toEqual([first, second]);
    registry.set(newChatAtom, undefined);
    expect(registry.get(chatAtom)).toEqual([]);
    const third = await ask("Colder");
    expect(third.talk).not.toBe(first.talk);
  });
});
