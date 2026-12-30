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
    group: fc.constantFrom("", "Weddings"),
  }),
  fc.record({ _tag: fc.constant("delete"), index: fc.nat(5) }),
  fc.record({
    _tag: fc.constant("rename"),
    index: fc.nat(5),
    name: fc.constantFrom("Mine", "Punchy", " ", "Autumn"),
  }),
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
          if ("index" in step && "name" in step) {
            const id = before[step.index]?.id ?? "nothing";
            page.act({ _tag: "rename", id, name: step.name });
          } else if ("index" in step) {
            const found = before[step.index];
            page.act({ _tag: "delete", id: found?.id ?? "nothing" });
            expected = expected.filter((_, i) => i !== step.index);
          } else {
            page.act(step);
            expected.push(step.modules);
            // An empty group is none.
            const { group } = page.all().at(-1)!;
            expect(group).toBe(step.group || undefined);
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

describe("a preset of the marketplace", () => {
  const preset = fc.record({
    id: fc.constantFrom("a", "b", "c"),
    name: fc.constantFrom("Mine", "Punchy", "Soft"),
    modules,
  });

  it("is there once, with the settings that came last", async () => {
    await fc.assert(
      fc.property(fc.array(preset, { maxLength: 8 }), (presets) => {
        localStorage.clear();
        const page = visit();
        page.act({ _tag: "save", name: "Mine", modules: {} });
        const last = new Map<string, unknown>();
        for (const preset of presets) {
          const before = page.all();
          page.act({ _tag: "install", preset });
          last.set(preset.id, preset.modules);
          const now = page.all();
          // An update keeps its place and its name.
          expect(now.map(({ id }) => id).slice(0, before.length)).toEqual(
            before.map(({ id }) => id),
          );
          expect(now.map(({ name }) => name).slice(0, before.length)).toEqual(
            before.map(({ name }) => name),
          );
          const names = [...builtinPresets, ...now].map(({ name }) => name);
          expect(new Set(names).size).toBe(names.length);
        }
        const [mine, ...added] = page.all();
        expect(mine).not.toHaveProperty("origin");
        expect(new Map(added.map((one) => [one.origin, one.modules]))).toEqual(
          last,
        );
        expect(added).toHaveLength(last.size);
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
