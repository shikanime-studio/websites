import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import { useAtomSet } from "@effect/atom-react";
import { useIsOnline } from "@shikanime-studio/design";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useWords } from "../i18n/messages";
import { moveLinkAtom, PageKeys } from "../rpc/client";
import { useRefusal } from "./useRefusal";

export interface LinkPlace {
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

/** What can be done with a link of one's own. */
export function useLinkMenu(
  id: string,
  {
    isFirst,
    isLast,
    onEdit,
    onRemove,
  }: LinkPlace & {
    readonly onEdit: () => void;
    readonly onRemove: () => void;
  },
): DropdownMenuItemData[] {
  const t = useWords();
  const refusal = useRefusal();
  const { change, isChanging } = useChange();
  const move = useAtomSet(moveLinkAtom, { mode: "promiseExit" });
  const isOff = !useIsOnline() || isChanging;
  const go = (way: "up" | "down") => () =>
    void change(
      () => move({ payload: { id, way }, reactivityKeys: PageKeys }),
      refusal,
    );
  return [
    { label: t("link.menuEdit"), onClick: onEdit, isDisabled: isOff },
    {
      label: t("link.menuUp"),
      onClick: go("up"),
      isDisabled: isOff || isFirst,
    },
    {
      label: t("link.menuDown"),
      onClick: go("down"),
      isDisabled: isOff || isLast,
    },
    { label: t("link.menuRemove"), onClick: onRemove, isDisabled: isOff },
  ];
}
