import type { Graph, ModuleSettings } from "@shikanime-studio/images";
import type { FileItem } from "../photos/fs";
import { Effect, Equal, Semaphore } from "effect";
import { family, make, withEquality } from "effect/reactivity/Atom";
import { drawnGraph } from "../edits/edit-graph";
import { activeEditsAtom, stackAtom } from "../edits/edits-atoms";
import { withPreset } from "../edits/preset-step";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { openPhotoAtom } from "../photos/photo-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { drawnWithAtom } from "../plugins/plugin-atoms";
import { presetListAtom } from "./preset-atoms";

/** What the open photo looks like with each preset, and all that was done to it. */

/** The picture without any preset, and the photo as it is now. */
export const NoPreset = "none";
export const AsItIs = "now";

/** Covers a third of a phone, on dense screens too. */
const LongEdge = 400;

/** While a slider is dragged, only the photo itself is drawn. */
const Rest = "300 millis";

/** The photo on screen goes first, so these never crowd the worker. */
const oneAtATime = Semaphore.makeUnsafe(1);

const drawnFor = family((id: string) =>
  make((get): Graph | null => {
    const graph = get(stackAtom);
    if (id === AsItIs) return drawnGraph(graph);
    if (id === NoPreset) return drawnGraph(withPreset(graph, null));
    const preset = get(presetListAtom).find((one) => one.id === id);
    return preset ? drawnGraph(withPreset(graph, preset)) : null;
  }).pipe(withEquality(Equal.equals)),
);

const activeKeyAtom = make((get) => get(activeEditsAtom)?.key ?? null);

/** Nothing where it can't be drawn. */
const picturesOf = (item: FileItem) =>
  family((id: string) =>
    engineRuntime.atom((get) =>
      Effect.gen(function* () {
        const overlays = get(drawnFor(id));
        const activeKey = get(activeKeyAtom);
        const options = { longEdge: LongEdge, ...get(drawnWithAtom) };
        const { photo, key } = yield* get.result(openPhotoAtom(item));
        // The edits of this photo, once they have loaded.
        if (!overlays || activeKey !== key) return null;
        yield* Effect.sleep(Rest);
        const drawing = photo.render({ overlays, options });
        return (yield* oneAtATime.withPermits(1)(drawing)).bitmap;
      }).pipe(
        Effect.tapError((error) =>
          Effect.logWarning("Could not draw a preset:", error),
        ),
        Effect.orElseSucceed(() => null),
      ),
    ),
  );

/** A family only holds its atoms weakly, so each photo keeps its own. */
const pictures = new WeakMap<FileItem, ReturnType<typeof picturesOf>>();

export function presetPictureAtom(item: FileItem, id: string) {
  const known = pictures.get(item) ?? picturesOf(item);
  pictures.set(item, known);
  return known(id);
}

/** Another photo as the camera made it, with a look and without. */
export const lookOnAtom = (item: FileItem, modules: ModuleSettings) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const { photo } = yield* get.result(loadedPhotoAtom(item));
      const plain = { mask: { kind: "all" as const }, opacity: 1 };
      const options = { longEdge: LongEdge, ...get(drawnWithAtom) };
      const drawn = (modules: ModuleSettings) =>
        oneAtATime.withPermits(1)(
          photo.render({ overlays: [{ ...plain, modules }], options }),
        );
      const before = (yield* drawn({})).bitmap;
      return { before, after: (yield* drawn(modules)).bitmap };
    }),
  );
