import type { CropParams } from "@shikanime-studio/images";
import type { FileItem } from "../photos/fs";
import { Effect, Equal, Option } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { family, make, runtime, withEquality } from "effect/reactivity/Atom";
import { EditsStore } from "../edits/edits-store";
import { partIn } from "../edits/photo-parts";
import { storedAtom } from "../edits/stored-atoms";
import { editsKeyOf } from "../photos/fs";
import { cropOf, isCropped } from "./crop";

/** Shares its store with all others: runtimes build one layer only once. */
const storeRuntime = runtime(EditsStore.layer);

/** Which time the edits of a photo were stored last. */
const lastStoredAtom = family((key: string) =>
  make((get) => get(storedAtom).lastOf.get(key)),
);

const loadedCropAtom = family((item: FileItem) =>
  storeRuntime.atom((get) =>
    Effect.gen(function* () {
      const key = yield* editsKeyOf(item);
      get(lastStoredAtom(key));
      const { load } = yield* EditsStore;
      const edits = Option.getOrNull(yield* load(key));
      const visible = edits?.draft.filter((step) => step.visible) ?? [];
      const crop = cropOf({ crop: partIn(visible, "crop") ?? {} });
      return isCropped(crop) ? crop : null;
    }).pipe(Effect.orElseSucceed(() => null)),
  ),
);

/**
 * How a photo is cropped, as it was stored last, whether it is on screen or
 * not: nothing without a crop, and `undefined` until that is known. It only
 * changes with the crop, as pictures are made again with it.
 */
export const storedCropAtom = family((item: FileItem) =>
  make((get): CropParams | null | undefined =>
    getOrElse(get(loadedCropAtom(item)), () => undefined),
  ).pipe(withEquality(Equal.equals)),
);
