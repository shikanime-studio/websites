import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Arrived } from "../camera/arrival";
import type { FileItem } from "../photos/fs";
import { Effect, Result, Stream } from "effect";
import { getResult, toStream } from "effect/reactivity/AtomRegistry";
import { arrivedAtom } from "../camera/arrival";
import { changeEdits } from "../edits/change-edits";
import { defaultPasteOptions, pasteInto } from "../edits/copied";
import { editsRuntime } from "../edits/edit-session";
import { systemStamp } from "../edits/edits";
import { changeAll, settleEdits } from "../edits/together-atoms";
import { editsKeyOf, isPhoto } from "../photos/fs";
import { galleryAtom } from "../photos/photo-atoms";
import { isSamePlace } from "../projects/place";
import { openPlaceAtom } from "../ui-atoms";

/** A new photo looks like the one before it, so that who shoots edits one. */

const draftOf = Effect.fnUntraced(function* (
  item: FileItem,
  registry: AtomRegistry,
) {
  yield* settleEdits(registry);
  const key = yield* editsKeyOf(item);
  const { draft } = yield* changeEdits(key, Result.succeed, registry);
  return draft;
});

const editLikeLast = Effect.fnUntraced(function* (
  { place, names, after }: Arrived,
  registry: AtomRegistry,
) {
  const open = registry.get(openPlaceAtom);
  if (after === null || !isSamePlace(open, place)) return;
  const all = yield* getResult(registry, galleryAtom(open), {
    suspendOnWaiting: true,
  });
  // It may be the JPEG that goes with a RAW.
  const last = all.find((item) =>
    [item, ...item.sidecars].some(({ name }) => name === after),
  );
  const items = all.filter(
    (item) => item !== last && isPhoto(item) && names.includes(item.name),
  );
  if (!last || items.length === 0) return;
  const draft = yield* draftOf(last, registry);
  yield* changeAll(
    items,
    (edits) =>
      // Who was faster, or another program, has edited it.
      edits.versions.length > 1
        ? edits
        : pasteInto(edits, draft, defaultPasteOptions, systemStamp),
    registry,
  );
});

/** Does it whenever photos came, for as long as something mounts this. */
export const editLikeLastAtom = editsRuntime.atom(({ registry }) =>
  toStream(registry, arrivedAtom).pipe(
    Stream.filter((arrived) => arrived.length > 0),
    Stream.runForEach(() => {
      const arrived = registry.get(arrivedAtom);
      registry.set(arrivedAtom, []);
      return Effect.forEach(
        arrived,
        (one) =>
          Effect.catch(editLikeLast(one, registry), (error) =>
            Effect.logError("Could not change a photo:", error),
          ),
        { discard: true },
      );
    }),
  ),
);
