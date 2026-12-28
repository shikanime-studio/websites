import { Effect } from "effect";
import { makeDatabase } from "../database";
import { pictureIdOf } from "./pictures";

/** Where the pictures that edits draw with are kept, by their ids. */

const { ask } = makeDatabase("fade-pictures", ["pictures"]);

/** Keeps a picture, and says what it is known by from now on. */
export const keepPicture = Effect.fnUntraced(function* (picture: Blob) {
  const id = yield* pictureIdOf(picture);
  yield* ask("pictures", "readwrite", (store) => store.put(picture, id));
  return id;
});

/** A picture, or nothing when this device does not have it. */
export const findPicture = (id: string) =>
  Effect.map(
    ask("pictures", "readonly", (store) => store.get(id)),
    (kept) => (kept instanceof Blob ? kept : null),
  );
