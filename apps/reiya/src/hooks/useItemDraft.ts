import type { OwnItemType } from "@shikanime-studio/reiya-sdk/own-merch";
import type { ItemDraft } from "../lib/own-merch/written";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { Option } from "effect";
import { useState } from "react";
import {
  Currencies,
  isAddressOrNothing,
  itemDraft,
  readItemDraft,
} from "../lib/own-merch/written";
import { OwnMerchKeys, saveItemAtom } from "../rpc/client";
import { useMerchRefusal } from "./useMerchRefusal";

/** A piece while it is written, until it is published. */
export function useItemDraft(
  item: OwnItemType | undefined,
  onDone: () => void,
) {
  const [draft, setDraft] = useState(() => itemDraft(item, Currencies[0]));
  const [isRefused, setIsRefused] = useState(false);
  const refusal = useMerchRefusal();
  const { change, isChanging } = useChange();
  const saveItem = useAtomSet(saveItemAtom, { mode: "promiseExit" });
  const send = async () => {
    const written = readItemDraft(draft);
    if (Option.isNone(written)) return setIsRefused(true);
    const payload = { id: item?.id ?? null, ...written.value };
    const isDone = await change(
      () => saveItem({ payload, reactivityKeys: OwnMerchKeys }),
      refusal,
    );
    if (isDone) onDone();
  };
  return {
    draft,
    /** Changes a part of it, from how it is by then. */
    write: (change: (before: ItemDraft) => Partial<ItemDraft>) =>
      setDraft((before) => ({ ...before, ...change(before) })),
    isWrong: {
      name: isRefused && draft.name.trim() === "",
      shop: isRefused && !isAddressOrNothing(draft.shopUrl),
    },
    isSaving: isChanging,
    save: () => void send(),
  };
}
