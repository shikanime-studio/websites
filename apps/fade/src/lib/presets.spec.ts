import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { findPlugin } from "./plugins";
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
