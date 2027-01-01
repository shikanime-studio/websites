import type { SentPicture } from "@shikanime-studio/fade-sdk/shared-module";
import type { AddedEffect } from "@shikanime-studio/images";
import { picturesOf } from "@shikanime-studio/images";
import { Effect } from "effect";
import { call } from "../../rpc/client";
import { pictureTypeOf } from "../backdrops/picture-contents";
import { PictureMissing } from "../backdrops/pictures";
import { findPicture, keepPicture } from "../backdrops/pictures-store";

/** The pictures that an effect draws with, from wherever they are. */

/** Keeps one under what it is, whatever it was said to be. */
const keepContents = Effect.fnUntraced(function* (contents: Uint8Array) {
  const type = pictureTypeOf(contents);
  if (type === undefined) return undefined;
  return yield* keepPicture(new Blob([new Uint8Array(contents)], { type }));
});

/** Keeps those that came along with an effect. */
export const keepPictures = (pictures: readonly SentPicture[] = []) =>
  Effect.forEach(pictures, ({ contents }) => keepContents(contents), {
    discard: true,
  });

const bringOne = Effect.fnUntraced(function* (id: string) {
  if (yield* findPicture(id)) return;
  // Whoever shared the effect sent it along.
  const { contents } = yield* call((client) =>
    client("openPicture", { picture: id }),
  );
  if ((yield* keepContents(contents)) !== id) {
    yield* new PictureMissing({ id });
  }
});

/** Sees to it that all of them are on this device. */
export const bringPictures = (effect: AddedEffect) =>
  Effect.forEach(
    picturesOf(effect),
    (id) =>
      Effect.catchCause(bringOne(id), (cause) =>
        Effect.andThen(
          Effect.logWarning("Could not bring a picture:", cause),
          new PictureMissing({ id }),
        ),
      ),
    { concurrency: "unbounded", discard: true },
  );

const readOne = Effect.fnUntraced(function* (id: string) {
  const picture = yield* findPicture(id);
  if (!picture) return [];
  const contents = yield* Effect.promise(() => picture.arrayBuffer());
  return [{ id, contents: new Uint8Array(contents) }];
});

/** Those that are on this device, to send them along with the effect. */
export const picturesToSend = (effect: AddedEffect) =>
  Effect.map(
    Effect.forEach(picturesOf(effect), readOne),
    (found): readonly SentPicture[] => found.flat(),
  );
