import type {
  ListedAction,
  ListedEffect,
  ListedPlugin,
  ListedPreset,
} from "@shikanime-studio/effects/listed";
import type { OwnAction } from "../actions/own-actions";
import type { OwnEffect } from "../effects/own-effects";
import type { Preset } from "../presets/presets";
import type { ModuleTag } from "./module-tags";
import type { ModuleWords } from "./modules";
import { LookTags } from "@shikanime-studio/effects/tags";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ModuleTags } from "./module-tags";
import { findModules, listModules, switchOf, triedOf } from "./modules";
import { plugins } from "./plugins";
import { toolLooks } from "./tool-looks";
import { shownValues, slidersOf } from "./tried";

const id = fc.stringMatching(/^m[a-z]{4,8}$/);
const line = fc.string({ minLength: 1, maxLength: 12 });
const tags = fc.shuffledSubarray([...LookTags], { minLength: 1 });
const about = {
  id,
  name: line,
  author: line,
  tags,
  about: fc.record({ en: line }),
};
const effect: fc.Arbitrary<ListedEffect> = fc.record({
  ...{ ...about, _tag: fc.constant("effect" as const), source: line },
});
const preset: fc.Arbitrary<ListedPreset> = fc.record({
  ...{ ...about, _tag: fc.constant("preset" as const) },
  modules: fc.constant({}),
});
const action: fc.Arbitrary<ListedAction> = fc.record({
  ...{ ...about, _tag: fc.constant("action" as const), source: line },
});
const market = fc.uniqueArray(
  fc.oneof<fc.Arbitrary<ListedPlugin>[]>(effect, preset, action),
  { selector: (listed) => listed.id },
);

const someTaken = market.chain((market) =>
  fc.tuple(fc.constant(market), fc.subarray(market)),
);

const own = (one: ListedPlugin, key: string): OwnEffect => ({
  ...{ key, addedAt: 0, source: "", origin: { id: one.id, source: "" } },
});
const kept = ({ id: origin, name }: ListedPlugin): Preset => ({
  ...{ id: `kept-${origin}`, name, modules: {}, origin },
});
const allowed = ({ id, name: label }: ListedPlugin): OwnAction => ({
  ...{ id, source: "", declaration: { id, label } },
});

describe("listModules", () => {
  it("has every module once, at the same address before and after", async () => {
    await fc.assert(
      fc.property(someTaken, ([market, taken]) => {
        const effects = taken
          .filter(({ _tag }) => _tag === "effect")
          // Another device brought the same one again.
          .flatMap((one) => [own(one, one.id + 1), own(one, one.id + 2)]);
        const presets = taken.filter(({ _tag }) => _tag === "preset").map(kept);
        const actions = taken
          .filter(({ _tag }) => _tag === "action")
          .map(allowed);
        const before = listModules({ market }).map(({ id }) => id);
        const all = listModules({ actions, effects, presets, market });
        const ids = all.map(({ id }) => id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toEqual(expect.arrayContaining(before));
        expect(ids).toHaveLength(before.length + effects.length / 2);
        for (const module of all) {
          const isNew =
            market.some((one) => one.id === module.id) &&
            !taken.some((one) => one.id === module.id);
          expect(module.tags.includes("new")).toBe(isNew);
          expect(module._tag === "new").toBe(isNew);
        }
      }),
    );
  });

  it("leaves presets that people saved among the presets", async () => {
    await fc.assert(
      fc.property(id, line, (id, name) => {
        const mine = { id, name, modules: {} };
        expect(listModules({ presets: [mine] })).toEqual(listModules({}));
      }),
    );
  });

  it("doesn't offer people what they shared themselves", async () => {
    await fc.assert(
      fc.property(market, (market) => {
        const effects = market
          .filter(({ _tag }) => _tag === "effect")
          .map(({ id: key }) => ({ key, addedAt: 0, source: "" }));
        const presets = market
          .filter(({ _tag }) => _tag === "preset")
          .map(({ id, name }) => ({ id, name, modules: {} }));
        const shareable = market.filter(({ _tag }) => _tag !== "action");
        const all = listModules({ effects, presets, market: shareable });
        expect(all.some(({ _tag }) => _tag === "new")).toBe(false);
      }),
    );
  });

  it("has the one behind a link at its address, whoever made it", async () => {
    await fc.assert(
      fc.property(
        someTaken,
        fc.oneof(effect, preset),
        fc.constantFrom("author", "friend", "stranger"),
        ([market, taken], linked, who) => {
          const { id, name } = linked;
          const mine = { key: id, addedAt: 0, source: "" };
          const isEffect = linked._tag === "effect";
          const all = listModules({
            ...{ market, linked },
            effects: [
              ...(isEffect && who === "author" ? [mine] : []),
              ...(isEffect && who === "friend" ? [own(linked, "key")] : []),
            ],
            presets: [
              ...taken.filter(({ _tag }) => _tag === "preset").map(kept),
              ...(!isEffect && who === "author"
                ? [{ id, name, modules: {} }]
                : []),
              ...(!isEffect && who === "friend" ? [kept(linked)] : []),
            ],
          });
          const there = all.filter((one) => one.id === id);
          if (!market.some((one) => one.id === id)) {
            expect(there).toHaveLength(1);
            expect(there[0]!._tag === "new").toBe(
              who === "stranger" || (who === "author" && !isEffect),
            );
          }
        },
      ),
    );
  });

  it("gives each an address, a switch and a tag of its own", () => {
    const all = listModules({});
    for (const key of ["id", "switchId"] as const) {
      const values = all.flatMap((one) =>
        key in one ? [Reflect.get(one, key)] : [],
      );
      expect(new Set(values).size).toBe(values.length);
    }
    for (const { tags } of all) {
      expect(tags.length).toBeGreaterThan(0);
      expect(new Set(tags).size).toBe(tags.length);
    }
  });
});

describe("switchOf", () => {
  it("brings along what is not here, and turns what is", async () => {
    await fc.assert(
      fc.property(market, (market) => {
        for (const module of listModules({ market })) {
          const switched = switchOf(module);
          expect(switched).toEqual(
            module._tag === "new"
              ? { _tag: "new", listed: module.listed }
              : { _tag: "here", id: module.switchId },
          );
        }
      }),
    );
  });
});

describe("toolLooks", () => {
  it("knows every rendering module, and no other", () => {
    expect(Object.keys(toolLooks).sort()).toEqual(
      plugins.map(({ id }) => id).sort(),
    );
  });

  it.each(plugins)("shows $id with sliders that it has, moved", (plugin) => {
    const shown = Object.entries(toolLooks[plugin.id]?.shown ?? {});
    for (const [param, value] of shown) {
      const spec = plugin.params[param];
      expect(value).toBeGreaterThanOrEqual(spec!.min);
      expect(value).toBeLessThanOrEqual(spec!.max);
      expect(value).not.toBe(spec!.default);
    }
  });
});

describe("triedOf", () => {
  it("draws a tool with what shows it, and with nothing else", () => {
    for (const module of listModules({})) {
      const tried = triedOf(module);
      if (tried?._tag !== "tool") continue;
      const sliders = slidersOf(tried, null);
      expect(shownValues(tried, sliders)).toEqual(tried.shown);
    }
  });
});

describe("findModules", () => {
  const [module] = listModules({});
  const words: fc.Arbitrary<ModuleWords> = fc.record({
    ...{ module: fc.constant(module!), name: line, said: fc.array(line) },
    tags: fc.subarray([...ModuleTags]),
  });
  const modules = fc.array(words);
  const asked = fc.subarray<ModuleTag>([...ModuleTags], { maxLength: 3 });

  it("keeps those that have every tag, and leaves none of them out", async () => {
    await fc.assert(
      fc.property(modules, asked, (modules, tags) => {
        const has = (one: ModuleWords) =>
          tags.every((tag) => one.tags.includes(tag));
        const found = findModules(modules, { find: "", tags });
        expect(found).toEqual(modules.filter(has));
      }),
    );
  });

  it("finds each by any part of what is said about it", async () => {
    await fc.assert(
      fc.property(modules, fc.nat(), fc.nat(), (modules, from, length) => {
        for (const one of modules) {
          for (const said of [one.name, ...one.said]) {
            const start = from % said.length;
            const find = said.slice(start, start + 1 + length);
            expect(findModules(modules, { find, tags: [] })).toContain(one);
          }
        }
        const nothing = { find: "x".repeat(200), tags: [] };
        expect(findModules(modules, nothing)).toEqual([]);
      }),
    );
  });
});
