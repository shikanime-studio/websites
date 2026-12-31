import type { WrittenLinkType } from "@shikanime-studio/links-sdk/contract";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { addLinkAtom, changeLinkAtom, PageKeys } from "../rpc/client";
import { useRefusal } from "./useRefusal";

/** Adds a link, or changes the one with this id. Says whether it worked. */
export function useSaveLink(id: string | null) {
  const refusal = useRefusal();
  const { change, isChanging } = useChange();
  const add = useAtomSet(addLinkAtom, { mode: "promiseExit" });
  const replace = useAtomSet(changeLinkAtom, { mode: "promiseExit" });
  const save = (written: WrittenLinkType) =>
    id === null
      ? change(
          () => add({ payload: written, reactivityKeys: PageKeys }),
          refusal,
        )
      : change(
          () =>
            replace({ payload: { id, ...written }, reactivityKeys: PageKeys }),
          refusal,
        );
  return { save, isSaving: isChanging };
}
