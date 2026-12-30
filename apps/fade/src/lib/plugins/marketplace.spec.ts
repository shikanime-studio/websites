import type {
  ListedEffect,
  ListedPlugin,
  ListedPreset,
} from "@shikanime-studio/effects/listed";
import type { OwnEffect } from "../effects/own-effects";
import type { Preset } from "../presets/presets";
import { listedPlugins } from "@shikanime-studio/effects/listed";
import { Equal } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  aboutIn,
  Kinds,
  listedPresets,
  presetUpdateFor,
  searchListed,
  updateFor,
} from "./marketplace";
import { findPlugin, plugins } from "./plugins";

const line = fc.string({ minLength: 1, maxLength: 20 });
const said = {
  ...{ id: line, name: line, author: line },
  about: fc.record({ en: line, fr: line, ja: line }, { requiredKeys: ["en"] }),
};
const effect: fc.Arbitrary<ListedEffect> = fc.record({
  ...said,
  ...{ _tag: fc.constant("effect" as const), source: fc.string() },
});
const modules = fc.dictionary(line, fc.dictionary(line, fc.integer()));
const preset: fc.Arbitrary<ListedPreset> = fc.record({
  ...said,
  ...{ _tag: fc.constant("preset" as const), modules },
});
const listed: fc.Arbitrary<ListedPlugin> = fc.oneof(effect, preset);
const byId = { selector: ({ id }: ListedPlugin) => id };
const market = fc.uniqueArray(listed, byId);
const kind = fc.constantFrom(...Kinds);
const all = (query: string) => ({ query, kind: "all" as const });
const language = fc.constantFrom("en", "fr", "ja");

describe("the marketplace", () => {
  it.each(listedPlugins)(
    "has $id under an id that Fade does not use",
    (one) => {
      expect(plugins.map(({ id }) => id)).not.toContain(one.id);
    },
  );

  it.each(listedPresets)("has $id, which moves sliders of Fade", (one) => {
    for (const [id, values] of Object.entries(one.modules)) {
      for (const [param, value] of Object.entries(values)) {
        const spec = findPlugin(id)?.params[param];
        expect(value).toBeGreaterThanOrEqual(spec!.min);
        expect(value).toBeLessThanOrEqual(spec!.max);
        expect(value).not.toBe(spec!.default);
      }
    }
  });
});

describe("aboutIn", () => {
  it("is in the language of the reader, or else in English", async () => {
    await fc.assert(
      fc.property(listed, language, (one, language) => {
        const own = one.about[language];
        expect(aboutIn(one, language)).toBe(own ?? one.about.en);
      }),
    );
  });
});

describe("searchListed", () => {
  it("finds each by any part of what is said about it", async () => {
    await fc.assert(
      fc.property(
        ...[market, language, fc.nat(), fc.nat()],
        (market, language, from, length) => {
          expect(searchListed(market, all(""), language)).toEqual(market);
          for (const one of market) {
            for (const said of [one.name, one.author, aboutIn(one, language)]) {
              const start = from % said.length;
              const part = said.slice(start, start + 1 + length);
              expect(searchListed(market, all(part), language)).toContain(one);
            }
          }
        },
      ),
    );
  });

  it("finds nothing for a word that nobody said", async () => {
    await fc.assert(
      fc.property(market, language, (market, language) => {
        const nothing = all("x".repeat(200));
        expect(searchListed(market, nothing, language)).toEqual([]);
      }),
    );
  });

  it("keeps to one kind, and leaves none of it out", async () => {
    await fc.assert(
      fc.property(market, kind, language, (market, kind, language) => {
        const asked = { query: "", kind };
        expect(searchListed(market, asked, language)).toEqual(
          market.filter(({ _tag }) => kind === "all" || _tag === kind),
        );
      }),
    );
  });
});

describe("updateFor", () => {
  it("is there once the marketplace has another text of it", async () => {
    await fc.assert(
      fc.property(fc.uniqueArray(effect, byId), fc.string(), (all, before) => {
        for (const one of all) {
          const own: OwnEffect = {
            ...{ key: "", addedAt: 0, source: before },
            origin: { id: one.id, source: before },
          };
          const update = one.source === before ? undefined : one;
          expect(updateFor(own, all)).toBe(update);
          expect(updateFor({ ...own, origin: { ...one } }, all)).toBe(
            undefined,
          );
          const { origin: _, ...written } = own;
          expect(updateFor(written, all)).toBe(undefined);
        }
      }),
    );
  });
});

describe("presetUpdateFor", () => {
  it("is there once the marketplace has other settings for it", async () => {
    await fc.assert(
      fc.property(fc.uniqueArray(preset, byId), modules, (all, before) => {
        for (const one of all) {
          const mine: Preset = { id: "", name: "", modules: before };
          const isSame = Equal.equals(before, one.modules);
          expect(presetUpdateFor({ ...mine, origin: one.id }, all)).toBe(
            isSame ? undefined : one,
          );
          const taken = structuredClone(one.modules);
          expect(
            presetUpdateFor({ ...mine, origin: one.id, modules: taken }, all),
          ).toBe(undefined);
          expect(presetUpdateFor(mine, all)).toBe(undefined);
        }
      }),
    );
  });
});
