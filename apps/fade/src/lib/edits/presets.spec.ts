import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findPlugin } from "../plugins/plugins";
import { builtinPresets, presetsAtom } from "./presets";

afterEach(() => localStorage.clear());

/** A page of its own, which reads what an earlier one stored. */
function visit() {
  const registry = makeRegistry();
  registry.mount(presetsAtom);
  return {
    all: () => registry.get(presetsAtom),
    act: (action: Parameters<typeof registry.set<any, any>>[1]) =>
      registry.set(presetsAtom, action),
  };
}

const modules = fc.dictionary(
  fc.constantFrom("light", "color"),
  fc.dictionary(fc.constantFrom("a", "b"), fc.integer({ min: 1, max: 9 })),
);
const action = fc.oneof(
  fc.record({
    _tag: fc.constant("save"),
    name: fc.constantFrom("Mine", "Punchy", " ", "Mine 2"),
    modules,
  }),
  fc.record({ _tag: fc.constant("delete"), index: fc.nat(5) }),
);

describe("presetsAtom", () => {
  it("keeps what was saved and not deleted, each under its own name", async () => {
    await fc.assert(
      fc.property(fc.array(action, { maxLength: 12 }), async (actions) => {
        localStorage.clear();
        const page = visit();
        let expected: unknown[] = [];
        for (const step of actions) {
          const before = page.all();
          if ("index" in step) {
            const found = before[step.index];
            page.act({ _tag: "delete", id: found?.id ?? "nothing" });
            expected = expected.filter((_, i) => i !== step.index);
          } else {
            page.act(step);
            expected.push(step.modules);
          }
          const now = page.all();
          expect(now.map((preset) => preset.modules)).toEqual(expected);
          const names = [...builtinPresets, ...now].map(({ name }) => name);
          expect(new Set(names).size).toBe(names.length);
        }
        await Promise.resolve();
        expect(visit().all()).toEqual(page.all());
      }),
    );
  });
});

describe("presets that leave the screen", () => {
  afterEach(() => void vi.useRealTimers());

  it("are still there when they are back, however long it took", async () => {
    vi.useFakeTimers();
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 2000 }), async (away) => {
        localStorage.clear();
        // As long as the registry of the app keeps what nothing shows.
        const registry = makeRegistry({ defaultIdleTTL: 400 });
        const hide = registry.mount(presetsAtom);
        await vi.advanceTimersByTimeAsync(50);
        const light = { exposure: 1 };
        registry.set(presetsAtom, {
          ...{ _tag: "save", name: "Mine", modules: { light } },
        });
        await vi.advanceTimersByTimeAsync(50);
        hide();
        await vi.advanceTimersByTimeAsync(away);
        registry.mount(presetsAtom);
        await vi.advanceTimersByTimeAsync(50);
        expect(registry.get(presetsAtom)).toHaveLength(1);
        expect(localStorage.getItem("fade-presets")).toContain("Mine");
      }),
    );
  });
});

describe("builtinPresets", () => {
  it("only use sliders that exist, within their range", () => {
    for (const { modules: preset } of builtinPresets) {
      for (const [id, values] of Object.entries(preset)) {
        for (const [param, value] of Object.entries(values)) {
          const spec = findPlugin(id)!.params[param]!;
          expect(value).toBeGreaterThanOrEqual(spec.min);
          expect(value).toBeLessThanOrEqual(spec.max);
          expect(value).not.toBe(spec.default);
        }
      }
    }
  });
});
