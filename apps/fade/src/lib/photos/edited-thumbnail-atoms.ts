import type { FileItem } from "./fs";
import { Effect, Equal, Option } from "effect";
import { family, make, setIdleTTL, withEquality } from "effect/reactivity/Atom";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { drawnGraph } from "../edits/edit-graph";
import { editsRuntime } from "../edits/edit-session";
import { EditsStore } from "../edits/edits-store";
import { changesNothing } from "../edits/photo-parts";
import { storedAtom } from "../edits/stored-atoms";
import { editedKeysAtom } from "../library/edited-atoms";
import { isPhoto } from "./chosen-atoms";
import { inTurn } from "./nearby-atoms";
import { openPhotoAtom } from "./photo-atoms";
import { engineRuntime } from "./photo-engine";
import { onThisScreen } from "./viewport-atoms";

/** What photos look like in a list with their edits. */

/**
 * Which edits of a photo are stored: a number that grows with each save on this
 * page, or `null` for a photo without any.
 */
const savedAtom = family((key: string) =>
  make((get): number | null => {
    const here = get(storedAtom).lastOf.get(key);
    return here ?? (get(editedKeysAtom).has(key) ? 0 : null);
  }),
);

/** The steps to draw, or nothing where the photo is as it was taken. */
const savedStepsAtom = family((key: string) =>
  editsRuntime
    .atom((get) => {
      if (get(savedAtom(key)) === null) return Effect.succeed(null);
      return Effect.gen(function* () {
        const { load } = yield* EditsStore;
        const edits = Option.getOrNull(yield* load(key));
        if (!edits || changesNothing(edits.draft)) return null;
        return drawnGraph(edits.draft);
      });
    })
    .pipe(withEquality(Equal.equals)),
);

/**
 * A photo with its edits, small. The nearest to the screen come first, one at a
 * time, and each again once its edits are saved. Until then, and where it can't
 * be drawn, a list has the photo as it was taken.
 */
export const editedThumbnailAtom = family((item: FileItem) =>
  engineRuntime
    .atom((get) =>
      Effect.gen(function* () {
        if (!isPhoto(item)) return null;
        const overlays = yield* get.result(savedStepsAtom(item.key));
        if (!overlays) return null;
        const draw = Effect.gen(function* () {
          const opened = openPhotoAtom(item);
          // It leaves the graphics card with the last who holds it.
          yield* mount(get.registry, opened);
          const { photo } = yield* getResult(get.registry, opened);
          const { thumbnail, finest } = PAGE_POLICY.edge;
          const options = { longEdge: onThisScreen(thumbnail), finest };
          const { bitmap } = yield* photo.render({ overlays, options });
          return bitmap;
        }).pipe(Effect.scoped);
        return yield* inTurn(item, get.registry, "draw")(draw);
      }).pipe(
        Effect.tapError((error) =>
          Effect.logWarning("Could not draw a small photo:", error),
        ),
        Effect.orElseSucceed(() => null),
      ),
    )
    .pipe(setIdleTTL(PAGE_POLICY.kept.thumbnails)),
);
