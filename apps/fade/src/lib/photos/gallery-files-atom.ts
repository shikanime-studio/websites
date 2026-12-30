import { isSuccess } from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { openPlaceAtom } from "../ui-atoms";
import { galleryAtom } from "./photo-atoms";

/**
 * The listing as a plain array, readable from a write context. Before the
 * scan settles there is nothing to show yet, so it answers with no files.
 */
export const galleryFilesAtom = make((get) => {
  const place = get(openPlaceAtom);
  const result = get(galleryAtom(place));
  return isSuccess(result) ? result.value : [];
});
