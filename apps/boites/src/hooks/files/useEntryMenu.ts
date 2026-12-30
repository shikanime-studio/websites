import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import type { Doing } from "../../lib/files/doing";
import type { Shown } from "../../lib/files/folder";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useIsOnline } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { isOnlyHere } from "../../lib/files/addresses";
import { removeAtom } from "../../lib/files/files-atoms";
import { useReported } from "../useReported";

/** What can be done with a file as well as with a folder. */
export function useEntryMenu(
  entry: Shown,
  onDo: (doing: Doing) => void,
): DropdownMenuItemData[] {
  const t = useWords();
  const toast = useToast();
  const reported = useReported();
  const remove = useAtomSet(removeAtom, { mode: "promiseExit" });
  const isOnline = useIsOnline();
  const isWaiting = isOnlyHere(entry);
  // What Boites has can't be changed without it.
  const isDisabled = isWaiting || !isOnline;
  const { name } = entry;
  return [
    {
      label: t("files.rename"),
      onClick: () => onDo({ what: "rename", entry }),
      isDisabled,
    },
    {
      label: t("files.move"),
      onClick: () => onDo({ what: "move", entry }),
      isDisabled,
    },
    isWaiting
      ? {
          label: t("files.discard"),
          onClick: () => onDo({ what: "discard", entry }),
        }
      : {
          label: t("files.toBin"),
          onClick: async () => {
            if (await reported(remove(entry.id))) {
              toast({ body: t("files.inBin", { name }) });
            }
          },
          isDisabled,
        },
  ];
}
