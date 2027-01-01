import type { KeptPictureType } from "@shikanime-studio/reiya-sdk/own-merch";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { Effect } from "effect";
import { PAGE_POLICY } from "../lib/config";
import { smallPicture } from "../lib/own-merch/small-picture";
import { addPictureAtom } from "../rpc/client";
import { useMerchRefusal } from "./useMerchRefusal";

/** Makes pictures small and sends them, one after the other. */
export function useAddPictures(onAdded: (picture: KeptPictureType) => void) {
  const refusal = useMerchRefusal();
  const { change, isChanging } = useChange();
  const send = useAtomSet(addPictureAtom, { mode: "promiseExit" });
  const addOne = (file: File) =>
    smallPicture(file, PAGE_POLICY).pipe(
      Effect.flatMap((payload) =>
        Effect.flatten(Effect.promise(() => send({ payload }))),
      ),
      Effect.tap((picture) => Effect.sync(() => onAdded(picture))),
    );
  const add = (files: readonly File[]) =>
    void change(
      () =>
        Effect.runPromiseExit(Effect.forEach(files, addOne, { discard: true })),
      refusal,
    );
  return { add, isAdding: isChanging };
}
