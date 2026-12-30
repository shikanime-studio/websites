import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import type { ShownFile } from "../../lib/files/folder";
import { useAtomSet } from "@effect/atom-react";
import { useIsOnline } from "@shikanime-studio/design";
import { Download } from "@shikanime-studio/std/browser";
import { Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { fileAddress, isOnlyHere } from "../../lib/files/addresses";
import { keepAtom, letGoAtom } from "../../lib/files/files-atoms";
import { useReported } from "../useReported";

/** What can be done with a file alone. */
export function useFileMenu(
  file: ShownFile,
  /** What this device has of it. */
  held: File | undefined,
): DropdownMenuItemData[] {
  const t = useWords();
  const isOnline = useIsOnline();
  const reported = useReported();
  const keep = useAtomSet(keepAtom, { mode: "promiseExit" });
  const letGo = useAtomSet(letGoAtom, { mode: "promiseExit" });
  const isWaiting = isOnlyHere(file);
  return [
    {
      label: t("files.download"),
      onClick: () =>
        held
          ? Effect.runSync(Download.save(held, held.name))
          : window.location.assign(fileAddress(file)),
      isDisabled: !held && (isWaiting || !isOnline),
    },
    held && !isWaiting
      ? {
          label: t("files.letGo"),
          onClick: () => void reported(letGo(file)),
        }
      : {
          label: t("files.keep"),
          onClick: () => void reported(keep(file)),
          isDisabled: isWaiting || !isOnline,
        },
  ];
}
