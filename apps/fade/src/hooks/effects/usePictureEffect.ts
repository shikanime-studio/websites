import type { NewPictureEffect } from "../../lib/effects/picture-effects";
import { useAtom } from "@effect/atom-react";
import { Effect, Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { addPictureEffectAtom } from "../../lib/effects/picture-effects";
import { pickPicture } from "../../lib/photos/fs";

/** Makes an effect of a picture that someone picks. */
export function usePictureEffect({
  isOnPhoto,
  onAdded,
}: Pick<NewPictureEffect, "isOnPhoto"> & {
  readonly onAdded: (added: {
    /** What it is kept as. */
    readonly key: string;
    /** What edits know it by. */
    readonly id: string;
  }) => void;
}) {
  const [added, add] = useAtom(addPictureEffectAtom, { mode: "promiseExit" });
  const pick = async () => {
    const file = await Effect.runPromise(pickPicture);
    if (!file) return;
    const exit = await add({ file, isOnPhoto });
    if (Exit.isSuccess(exit)) onAdded(exit.value);
  };
  return {
    pick: () => void pick(),
    isMaking: added.waiting,
    hasFailed: AsyncResult.isFailure(added) && !added.waiting,
  };
}
