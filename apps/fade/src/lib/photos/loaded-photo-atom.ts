import type { FileItem } from "./fs";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect } from "effect";
import { family } from "effect/reactivity/Atom";
import { photoKey } from "../edits/edits-store";
import { engineRuntime } from "./photo-engine";

/** A photo on the GPU, for as long as something uses it. */
export const loadedPhotoAtom = family((item: FileItem) =>
  engineRuntime.atom(
    Effect.gen(function* () {
      const file = yield* item.read;
      const key = item.isKeyFixed ? item.key : photoKey(file);
      const engine = yield* PhotoEngine;
      const photo = yield* engine.open({ file, mimeType: item.mimeType });
      return { photo, key };
    }),
  ),
);
