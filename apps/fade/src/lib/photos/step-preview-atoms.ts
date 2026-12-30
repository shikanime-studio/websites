import type { Atom } from "effect/reactivity/Atom";
import type { FileItem } from "./fs";
import { Effect, Equal, Semaphore } from "effect";
import { family, make, withEquality } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { drawnGraph, graphUpTo } from "../edits/edit-graph";
import { activeEditsAtom, stackAtom } from "../edits/edits-atoms";
import { usesPeople } from "../people/people";
import { knownPeopleAtom } from "../people/people-atoms";
import { drawnWithAtom } from "../plugins/plugin-atoms";
import { openPhotoAtom } from "./photo-atoms";
import { engineRuntime } from "./photo-engine";

/** What the photo looks like at each step of its graph, and in each version. */

/** The node that the graph starts from, which is no step of the edits. */
export const PhotoNodeId = "photo";

/** Sharp on dense screens, and small enough to be drawn in between frames. */
const LongEdge = 160;

/** While a slider is dragged, only the photo itself is drawn. */
const Rest = "300 millis";

/** The photo on screen goes first, so these never crowd the worker. */
const oneAtATime = Semaphore.makeUnsafe(1);

const activeKeyAtom = make((get) => get(activeEditsAtom)?.key ?? null);

type Drawn = ReturnType<typeof drawnGraph>;

/** What is drawn at a node. It stays the same while later steps change. */
const drawnUpToAtom = family((id: string) =>
  make((get) => {
    const graph = id === PhotoNodeId ? [] : graphUpTo(get(stackAtom), id);
    return graph ? drawnGraph(graph) : null;
  }).pipe(withEquality(Equal.equals)),
);

/** The same while a slider moves, which only changes the draft. */
const versionsAtom = make((get) => get(activeEditsAtom)?.edits.versions ?? []);

const stacksAtom = make(
  (get) => new Map(get(versionsAtom).map(({ id, stack }) => [id, stack])),
);

/** What is drawn for a version, which never changes. */
const drawnVersionAtom = family((id: string) =>
  make((get) => {
    const graph = get(stacksAtom).get(id);
    return graph ? drawnGraph(graph) : null;
  }).pipe(withEquality(Equal.equals)),
);

/** Nothing where it can't be drawn. */
const previewsOf = (
  item: FileItem,
  drawnAtom: (id: string) => Atom<Drawn | null>,
) =>
  family((id: string) =>
    engineRuntime.atom((get) =>
      Effect.gen(function* () {
        const overlays = get(drawnAtom(id));
        const activeKey = get(activeKeyAtom);
        const options = { longEdge: LongEdge, ...get(drawnWithAtom) };
        const { photo, key } = yield* get.result(openPhotoAtom(item));
        // The edits of this photo, once they have loaded.
        if (!overlays || activeKey !== key) return null;
        yield* Effect.sleep(Rest);
        if (usesPeople(overlays)) {
          // Finding them takes long, and the other steps don't wait for it.
          yield* Effect.ignore(getResult(get.registry, knownPeopleAtom(item)), {
            log: true,
          });
        }
        const { bitmap } = yield* Semaphore.withPermit(
          oneAtATime,
          photo.render({ overlays, options }),
        );
        return bitmap;
      }).pipe(
        Effect.tapError((error) =>
          Effect.logWarning("Could not draw a preview:", error),
        ),
        Effect.orElseSucceed(() => null),
      ),
    ),
  );

/**
 * A family only holds its atoms weakly. One in another would be gone now and
 * then, and with it all previews, so each photo keeps its own.
 */
const previews = new WeakMap<FileItem, ReturnType<typeof ofPhoto>>();

const ofPhoto = (item: FileItem) => ({
  steps: previewsOf(item, drawnUpToAtom),
  versions: previewsOf(item, drawnVersionAtom),
});

function knownOf(item: FileItem) {
  const known = previews.get(item) ?? ofPhoto(item);
  previews.set(item, known);
  return known;
}

/** For a photo and a node of its graph. */
export const stepPreviewAtom = (item: FileItem, id: string) =>
  knownOf(item).steps(id);

/** For a photo and one of its versions. */
export const versionPreviewAtom = (item: FileItem, id: string) =>
  knownOf(item).versions(id);
