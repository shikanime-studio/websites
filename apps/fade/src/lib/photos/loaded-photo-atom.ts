import type { Shortfall } from "@shikanime-studio/images";
import type { FileItem } from "./fs";
import { UnreadablePhoto } from "@shikanime-studio/images";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect } from "effect";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { photoKey } from "../edits/edits-store";
import { engineRuntime } from "./photo-engine";

/**
 * With how much less than its file holds a photo was opened, by its key.
 * `unreadable`: it has nothing that can be shown.
 */
export const openedTroubleAtom = family((_key: string) =>
  keepAlive(make<Shortfall | "unreadable" | null>(null)),
);

/** A photo on the GPU, for as long as something uses it. */
export const loadedPhotoAtom = family((item: FileItem) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const file = yield* item.read;
      const key = item.isKeyFixed ? item.key : photoKey(file);
      const engine = yield* PhotoEngine;
      const photo = yield* engine.open({ file, mimeType: item.mimeType }).pipe(
        Effect.tapError((error) =>
          Effect.sync(() => {
            if (!(error instanceof UnreadablePhoto)) return;
            get.set(openedTroubleAtom(item.key), "unreadable");
          }),
        ),
      );
      get.set(openedTroubleAtom(item.key), photo.shortfall ?? null);
      return { photo, key };
    }),
  ),
);
