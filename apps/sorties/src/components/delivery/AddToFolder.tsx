import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useAddToFolder } from "../../hooks/delivery/useAddToFolder";
import { useWords } from "../../i18n/messages";
import { FileDrop } from "./FileDrop";

/** For who may add to the folder. The others see that they may not. */
export function AddToFolder({
  canAdd,
  project,
  token,
}: {
  canAdd: boolean;
  project: string;
  token: string;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { adding, add } = useAddToFolder(project, token);
  return (
    <FileDrop
      hint={
        onlineOnly.tooltip ?? t(canAdd ? "folder.addHint" : "folder.onlyLook")
      }
      isDisabled={!canAdd || onlineOnly.isDisabled === true}
      label={t("folder.add")}
      onDrop={add}
      sending={adding}
    />
  );
}
