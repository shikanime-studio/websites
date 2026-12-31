import type { Spot } from "@shikanime-studio/images";
import type { OpenPhoto } from "@shikanime-studio/images/worker";
import type { FnContext } from "effect/reactivity/Atom";
import type { PlacedShape } from "./retouch";
import { fillOf, marksFor, viewFor } from "@shikanime-studio/images";
import { ObjectFiller } from "@shikanime-studio/images/filler";
import { Array, Effect, Layer } from "effect";
import { keepAlive, make, runtime } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { globalLayer } from "../edits/edits";
import { activeEditsAtom, editActionAtom } from "../edits/edits-atoms";
import { partIn } from "../edits/photo-parts";
import { foundPeopleAtom } from "../people/people-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { SpotFinder } from "./spot-finder";
import { spotFinderLayer } from "./spot-finder-atoms";
import { spotsAtom } from "./spots-atom";

const fillerLayer = ObjectFiller.layer(
  () =>
    new Worker(new URL("../../workers/filler.worker.ts", import.meta.url), {
      type: "module",
    }),
);
const fillerRuntime = runtime(Layer.merge(fillerLayer, spotFinderLayer));

/** The objects that are being removed, in the order they were painted. */
export const removalsAtom = keepAlive(make<readonly PlacedShape[]>([]));

/** An object to cover, and what else is not to be copied over it. */
interface Hole {
  readonly shape: PlacedShape;
  readonly healed: readonly Spot[];
  readonly others: readonly PlacedShape[];
}

/** What covers an object of a photo: what is around it. */
const coverFor = Effect.fnUntraced(function* (
  photo: OpenPhoto,
  { shape, healed, others }: Hole,
  get: FnContext,
) {
  // As it was taken, but for the lens and what was healed before.
  const lenses = get(pluginsAtom).filter(({ kind }) => kind === "lens");
  const draft = get(activeEditsAtom)?.edits.draft;
  const lens = draft && partIn(draft, "lens");
  const layer = {
    ...globalLayer,
    modules: lens ? { lens } : {},
    spots: healed,
  };
  const { bitmap, ...drawn } = yield* photo.render({
    overlays: [layer],
    options: {
      longEdge: Math.max(photo.width, photo.height),
      view: viewFor(shape, photo),
      plugins: lenses.map(({ id }) => id),
      once: true,
    },
  });
  const filler = yield* ObjectFiller;
  const marks = marksFor(shape, [...healed, ...others], drawn);
  const cells = yield* filler.fill(bitmap, marks);
  const spot: Spot = {
    ...{ ...shape, clone: true, fromX: shape.x, fromY: shape.y },
    fill: fillOf(cells, drawn),
  };
  return spot;
});

/** Shows that shapes are being covered, for as long as that takes. */
const whileCovering = (shapes: readonly PlacedShape[], get: FnContext) =>
  Effect.acquireRelease(
    Effect.sync(() => get.set(removalsAtom, [...get(removalsAtom), ...shapes])),
    () =>
      Effect.sync(() =>
        get.set(
          removalsAtom,
          get(removalsAtom).filter((one) => !shapes.includes(one)),
        ),
      ),
  );

/** Covers an object of the selected photo with what is around it. */
export const removeObjectAtom = keepAlive(
  fillerRuntime.fn(
    Effect.fnUntraced(
      function* (shape: PlacedShape, get: FnContext) {
        const active = get(activeEditsAtom);
        const item = get(selectedItemAtom);
        if (!item || !active) return;
        yield* whileCovering([shape], get);
        const { photo } = yield* getResult(get.registry, loadedPhotoAtom(item));
        const hole = { shape, healed: get(spotsAtom), others: [] };
        const spot = yield* coverFor(photo, hole, get);
        // Someone can have gone on to another photo, which this is not for.
        if (get(activeEditsAtom)?.key !== active.key) return;
        const spots = [...get(spotsAtom), spot];
        get.set(editActionAtom, { _tag: "heal", spots });
      },
      Effect.scoped,
      Effect.tapError((error) =>
        Effect.logError("Could not remove an object:", error),
      ),
    ),
    // One can be painted over while another is still being covered.
    { concurrent: true },
  ),
);

/** Those who were covered before are found again: the photo still has them. */
const isCovered = (shape: PlacedShape, spots: readonly Spot[]) =>
  spots.some(
    ({ x, y, size, fill }) =>
      fill && x === shape.x && y === shape.y && size === shape.size,
  );

/**
 * Covers everyone in the background of the selected photo, as one change. It
 * answers with how many there were, and for which photo.
 */
export const removeBystandersAtom = keepAlive(
  fillerRuntime.fn(
    Effect.fnUntraced(
      function* (_: void, get: FnContext) {
        const active = get(activeEditsAtom);
        const item = get(selectedItemAtom);
        if (!item || !active) return null;
        const people = yield* getResult(get.registry, foundPeopleAtom(item));
        if (!people) return null;
        const { photo } = yield* getResult(get.registry, loadedPhotoAtom(item));
        const finder = yield* SpotFinder;
        const found = yield* finder.bystanders(people, photo);
        const bystanders = found.filter(
          ({ shapes }) =>
            !shapes.every((shape) => isCovered(shape, get(spotsAtom))),
        );
        const holes = bystanders.flatMap(({ shapes, others }) =>
          shapes.map((shape) => ({ shape, others })),
        );
        yield* whileCovering(
          holes.map(({ shape }) => shape),
          get,
        );
        const covers = yield* Effect.reduce(
          holes,
          () => Array.empty<Spot>(),
          (done, hole) =>
            coverFor(
              photo,
              { ...hole, healed: [...get(spotsAtom), ...done] },
              get,
            ).pipe(Effect.map((spot) => [...done, spot])),
        );
        if (get(activeEditsAtom)?.key !== active.key) return null;
        if (covers.length > 0) {
          const spots = [...get(spotsAtom), ...covers];
          get.set(editActionAtom, { _tag: "heal", spots });
        }
        return { item: item.key, count: bystanders.length };
      },
      Effect.scoped,
      Effect.tapError((error) =>
        Effect.logError("Could not remove people from the background:", error),
      ),
    ),
  ),
);
