import type { Spot } from "@shikanime-studio/images";
import type { FnContext } from "effect/reactivity/Atom";
import type { PlacedShape } from "./retouch";
import { fillOf, marksFor, viewFor } from "@shikanime-studio/images";
import { ObjectFiller } from "@shikanime-studio/images/filler";
import { Effect } from "effect";
import { keepAlive, make, runtime } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { globalLayer, globalLayerOf } from "../edits/edits";
import { activeEditsAtom, editActionAtom } from "../edits/edits-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { spotsAtom } from "./spots-atom";

const fillerRuntime = runtime(
  ObjectFiller.layer(
    () =>
      new Worker(new URL("../../workers/filler.worker.ts", import.meta.url), {
        type: "module",
      }),
  ),
);

/** The objects that are being removed, in the order they were painted. */
export const removalsAtom = keepAlive(make<readonly PlacedShape[]>([]));

/** Covers an object of the selected photo with what is around it. */
export const removeObjectAtom = keepAlive(
  fillerRuntime.fn(
    Effect.fnUntraced(function* (shape: PlacedShape, get: FnContext) {
      const active = get(activeEditsAtom);
      const item = get(selectedItemAtom);
      if (!item || !active) return;
      get.set(removalsAtom, [...get(removalsAtom), shape]);
      const isDone = Effect.sync(() =>
        get.set(
          removalsAtom,
          get(removalsAtom).filter((one) => one !== shape),
        ),
      );
      yield* Effect.gen(function* () {
        const { photo } = yield* getResult(get.registry, loadedPhotoAtom(item));
        // As it was taken, but for the lens and what was healed before.
        const lenses = get(pluginsAtom).filter(({ kind }) => kind === "lens");
        const healed = get(spotsAtom);
        const { modules } = globalLayerOf(active.edits.draft);
        const isLens = (id: string) => lenses.some((lens) => lens.id === id);
        const layer = {
          ...globalLayer,
          modules: Object.fromEntries(
            Object.entries(modules).filter(([id]) => isLens(id)),
          ),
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
        const marks = marksFor(shape, healed, drawn);
        const cells = yield* filler.fill(bitmap, marks);
        // Someone can have gone on to another photo, which this is not for.
        if (get(activeEditsAtom)?.key !== active.key) return;
        const spot: Spot = {
          ...{ ...shape, clone: true, fromX: shape.x, fromY: shape.y },
          fill: fillOf(cells, drawn),
        };
        const spots = [...get(spotsAtom), spot];
        get.set(editActionAtom, { _tag: "heal", spots });
      }).pipe(
        Effect.tapError((error) =>
          Effect.logError("Could not remove an object:", error),
        ),
        Effect.ensuring(isDone),
      );
    }),
    // One can be painted over while another is still being covered.
    { concurrent: true },
  ),
);
