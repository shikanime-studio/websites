import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import type { ShownFile } from "../../lib/drive/drive-atoms";
import { useAtomSet } from "@effect/atom-react";
import { useIsOnline } from "@shikanime-studio/design";
import { Download } from "@shikanime-studio/std/browser";
import { Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { fileAddress, isOnlyHere } from "../../lib/drive/addresses";
import { useDrivePlace } from "../../lib/drive/drive-place";
import { useReported } from "./useReported";

/** What can be done with a file besides deleting it. */
export function useFileMenu(
  file: ShownFile,
  held: File | undefined,
): DropdownMenuItemData[] {
  const t = useWords();
  const isOnline = useIsOnline();
  const reported = useReported();
  const { atoms, files } = useDrivePlace();
  const keep = useAtomSet(atoms.keep, { mode: "promiseExit" });
  const letGo = useAtomSet(atoms.letGo, { mode: "promiseExit" });
  const isWaiting = isOnlyHere(file);
  return [
    {
      label: t("drive.download"),
      onClick: () =>
        held
          ? Effect.runSync(Download.save(held, held.name))
          : window.location.assign(fileAddress(files, file)),
      isDisabled: !held && (isWaiting || !isOnline),
    },
    held && !isWaiting
      ? {
          label: t("drive.letGo"),
          onClick: () => void reported(letGo(file)),
        }
      : {
          label: t("drive.keep"),
          onClick: () => void reported(keep(file)),
          isDisabled: isWaiting || !isOnline,
        },
  ];
}
