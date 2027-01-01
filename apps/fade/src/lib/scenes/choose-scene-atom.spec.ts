import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { listedPlace } from "../../testings/listed-place";
import { orderAtom, shownFilesAtom } from "../library/shown-atoms";
import {
  chooseFilesAtom,
  isChoosingAtom,
  tickedFilesAtom,
} from "../photos/chosen-atoms";
import { galleryFilesAtom, galleryViewAtom } from "../photos/gallery-atoms";
import { openPlaceAtom } from "../ui-atoms";
import { tickedOf, tickSceneAtom } from "./choose-scene-atom";
import { sceneOfAtom, showsScenesAtom } from "./scene-atoms";
import { sectionsOf } from "./scenes";

const Hour = 3_600_000;

/** Photos in the library, by scene. Each was taken in one of these hours. */
async function open(hours: readonly number[]) {
  const registry = AtomRegistry.make();
  registry.mount(galleryViewAtom);
  // A date of zero is none.
  const times = hours.map((hour) => (hour + 1) * Hour);
  registry.set(openPlaceAtom, listedPlace(times));
  await expect
    .poll(() => registry.get(galleryFilesAtom).length)
    .toBe(hours.length);
  registry.mount(tickedFilesAtom);
  registry.mount(shownFilesAtom);
  registry.set(orderAtom, { by: "name", direction: "usual" });
  registry.set(showsScenesAtom, true);
  const shown = () => registry.get(shownFilesAtom);
  const sections = () =>
    sectionsOf(
      shown().map(({ key }) => key),
      registry.get(sceneOfAtom),
    );
  return { registry, shown, sections };
}
// Ten at most, so that their names are in the order of their numbers.
const hours = fc.array(fc.nat(4), { minLength: 1, maxLength: 10 });

it("has a scene for each hour of photos, and the order within it", async () => {
  await fc.assert(
    fc.asyncProperty(hours, async (taken) => {
      const { registry, shown } = await open(taken);
      const expected = taken
        .map((hour, i) => ({ hour, name: `${i}.jpg`, i }))
        .sort((a, b) => a.hour - b.hour || a.i - b.i);
      const names = shown().map(({ name }) => name);
      expect(names).toEqual(expected.map(({ name }) => name));
      registry.dispose();
    }),
    { numRuns: 30 },
  );
});

it("ticks a whole scene, and takes only that one out again", async () => {
  await fc.assert(
    fc.asyncProperty(
      hours,
      fc.nat(),
      fc.array(fc.boolean(), { minLength: 10, maxLength: 10 }),
      async (taken, nth, isTicked) => {
        const { registry, shown, sections } = await open(taken);
        const chosen = shown().filter((_, i) => isTicked[i]);
        registry.set(chooseFilesAtom, chosen);
        registry.set(isChoosingAtom, chosen.length > 0);
        const ticked = () => registry.get(tickedFilesAtom);
        const before = ticked();
        const section = sections()[nth % sections().length]!;
        const { first, count } = section;
        const ofScene = shown().slice(first, first + count);
        const others = before.filter((file) => !ofScene.includes(file));
        const wasAll = tickedOf(ofScene, before) === "all";

        registry.set(tickSceneAtom, section);
        expect(tickedOf(ofScene, ticked())).toBe(wasAll ? "none" : "all");
        expect(ticked().filter((file) => !ofScene.includes(file))).toEqual(
          others,
        );
        registry.set(tickSceneAtom, section);
        expect(tickedOf(ofScene, ticked())).toBe(wasAll ? "all" : "none");
        registry.dispose();
      },
    ),
    { numRuns: 50 },
  );
});
