import type { PhotoEdits, Stamp } from "../lib/edits/edits";
import { languages } from "@shikanime-studio/design/i18n";
import { everyColor, toRenderPlugin } from "@shikanime-studio/images";
import { anyAddedEffect } from "@shikanime-studio/images/effect-fixture";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { stepsIn } from "../lib/edits/edit-graph";
import {
  addLayer,
  addSplit,
  commit,
  createEdits,
  forkFrom,
  GlobalLayerId,
  NewLayerKinds,
  patchLayer,
  replaceDraft,
  setParam,
  shownVersion,
} from "../lib/edits/edits";
import { pieceOf } from "../lib/edits/transactions";
import { knowPlugins, plugins } from "../lib/plugins/plugins";
import { versionLabel } from "../lib/releases/releases";
import { useEditWords } from "./edit-words";
import { hookIn } from "./testing";

const stamp: Stamp = { id: () => crypto.randomUUID(), now: () => 0 };
const [en, fr, ja] = languages.map(({ code }) => hookIn(code, useEditWords));

const setting = fc
  .constantFrom(
    ...plugins.flatMap((plugin) =>
      Object.keys(plugin.params).map((param) => ({ plugin, param })),
    ),
  )
  .chain(({ plugin, param }) => {
    const { min, max } = plugin.params[param]!;
    return fc
      .double({ min, max, noNaN: true })
      .map(
        (value) => (edits: PhotoEdits) =>
          setParam(edits, GlobalLayerId, plugin.id, param, value),
      );
  });
const step = fc.constantFrom(
  (edits: PhotoEdits) => addLayer(edits, "linear", stamp),
  (edits: PhotoEdits) => addLayer(edits, "radial", stamp),
  (edits: PhotoEdits) => addLayer(edits, "brush", stamp),
  (edits: PhotoEdits) => addLayer(edits, "people", stamp),
  (edits: PhotoEdits) => addLayer(edits, "range", stamp),
  (edits: PhotoEdits) => addSplit(edits, stamp),
  (edits: PhotoEdits) =>
    patchLayer(edits, stepsIn(edits.draft).at(-1)!.id, { visible: false }),
  (edits: PhotoEdits) =>
    patchLayer(edits, stepsIn(edits.draft).at(-1)!.id, { opacity: 0.5 }),
  (edits: PhotoEdits) =>
    patchLayer(edits, stepsIn(edits.draft).at(-1)!.id, { range: everyColor }),
  (edits: PhotoEdits) =>
    patchLayer(edits, stepsIn(edits.draft).at(-1)!.id, {
      picture: "0".repeat(32),
    }),
);
/** The edits after some that were saved together, over and over. */
const edited = fc
  .array(fc.array(fc.oneof(setting, step), { minLength: 1, maxLength: 3 }), {
    maxLength: 4,
  })
  .map((rounds) =>
    rounds.reduce(
      (edits, changes) =>
        commit(
          changes.reduce((next, change) => change(next), edits),
          stamp,
        ),
      createEdits(stamp),
    ),
  );

describe("useEditWords", () => {
  it("says of each version in English what was saved with it", async () => {
    await fc.assert(
      fc.property(edited, (edits) => {
        for (const version of edits.versions) {
          expect(en!.version(edits, version)).toBe(version.label);
        }
      }),
    );
  });

  it("says something for an effect that is gone, in every language", async () => {
    await fc.assert(
      fc.property(anyAddedEffect, (effect) => {
        const { id } = effect.declaration;
        fc.pre(!plugins.some((plugin) => plugin.id === id));
        const params = toRenderPlugin(effect).params;
        const names = Object.keys(params);
        knowPlugins([toRenderPlugin(effect)]);
        const changed = names.reduce((edits, name) => {
          const { default: usual, max, min } = params[name]!;
          const value = usual === max ? min : max;
          return setParam(edits, GlobalLayerId, id, name, value);
        }, createEdits(stamp));
        knowPlugins([]);
        const edits = commit(changed, stamp);
        for (const words of [en, fr, ja]) {
          expect(words!.version(edits, shownVersion(edits))).toContain(id);
        }
      }),
    );
  });

  it("says a version, a step and a fork in the reader's language", () => {
    const first = createEdits(stamp);
    const lit = commit(
      setParam(first, GlobalLayerId, "light", "exposure", 0.5),
      stamp,
    );
    const radial = commit(addLayer(lit, "radial", stamp), stamp);
    const names = [first, lit, radial].map((edits) => shownVersion(edits));
    expect(names.map((version) => fr!.version(radial, version))).toEqual([
      "Original",
      "Exposition 0,50",
      "Ajout de Radial 1",
    ]);
    expect(names.map((version) => ja!.version(radial, version))).toEqual([
      "オリジナル",
      "露光量 0.50",
      "円形 1を追加",
    ]);
    expect(fr!.step("Global")).toBe("Global");
    expect(ja!.step("Whole 2")).toBe("写真全体 2");
    expect(ja!.step("Exposure 3")).toBe("露光量 3");
    expect(fr!.step("Match colors")).not.toBe("Match colors");
    expect(ja!.step("Faceshape 1")).not.toBe("Faceshape 1");
    expect(ja!.step("Brush 12")).toBe("ブラシ 12");
    const { forks } = forkFrom(lit, first.versions[0]!.id, stamp);
    expect(forks.map(({ name }) => fr!.fork(name))).toEqual([
      "Principale",
      "Variante 1",
    ]);
  });

  it("says which release edits were taken back from", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 1e6 }), (number) => {
        const edits = replaceDraft(
          createEdits(stamp),
          ...([[], versionLabel({ number }), stamp] as const),
        );
        const names = [en, fr, ja].map((words) =>
          words!.version(edits, shownVersion(edits)),
        );
        expect(names).toEqual([
          ...[`Release ${number}`, `Livraison ${number}`, `リリース${number}`],
        ]);
      }),
    );
  });

  it("knows a step by what it was made for, as English says it", async () => {
    const piece = fc.constantFrom(
      ...plugins.flatMap((plugin) =>
        Object.keys(plugin.params).map((param) => pieceOf(plugin, param).name),
      ),
    );
    await fc.assert(
      fc.property(piece, fc.integer({ min: 2, max: 99 }), (name, number) => {
        expect(en!.step(name)).toBe(name);
        expect(en!.step(`${name} ${number}`)).toBe(`${name} ${number}`);
        for (const words of [fr, ja]) {
          expect(words!.step(`${name} ${number}`)).toBe(
            `${words!.step(name)} ${number}`,
          );
        }
      }),
    );
  });

  it("has words for every kind of step", async () => {
    const kinds = fc.constantFrom(...NewLayerKinds);
    await fc.assert(
      fc.property(kinds, fc.integer({ min: 1, max: 4 }), (kind, count) => {
        const same = Array.from<typeof kind>({ length: count }).fill(kind);
        const edits = same.reduce(
          (before, one) => addLayer(before, one, stamp),
          createEdits(stamp),
        );
        const { name } = stepsIn(edits.draft).at(-1)!;
        expect(en!.step(name)).toContain(` ${count}`);
        // In French, some words are the same.
        expect(ja!.step(name)).toContain(` ${count}`);
        expect(ja!.step(name)).not.toBe(name);
      }),
    );
  });

  it("leaves alone what a person or an assistant wrote", () => {
    const edits = setParam(
      createEdits(stamp),
      ...([GlobalLayerId, "light", "exposure", 1] as const),
    );
    const named = replaceDraft(
      createEdits(stamp),
      ...([edits.draft, "Brighter sky", stamp] as const),
    );
    expect(ja!.version(named, shownVersion(named))).toBe("Brighter sky");
    expect(ja!.step("Sky")).toBe("Sky");
    expect(ja!.fork("Main: Sky")).toBe("Main: Sky");
  });
});
