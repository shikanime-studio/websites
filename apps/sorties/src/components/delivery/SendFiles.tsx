import { useLocale } from "@astryxdesign/core/i18n";
import { MaxFileBytes, MaxFiles } from "@shikanime-studio/app/access/transfer";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { formatBytes } from "@shikanime-studio/preview/format-bytes";
import { useSendFiles } from "../../hooks/delivery/useSendFiles";
import { useWords } from "../../i18n/messages";
import { FileDrop } from "./FileDrop";

/** Sends files with Transfert, for a week. */
export function SendFiles({
  onRefused,
  sortieId,
  token,
}: {
  onRefused: () => void;
  sortieId: string;
  token: string;
}) {
  const t = useWords();
  const lang = useLocale();
  const onlineOnly = useOnlineOnly();
  const limits = { count: MaxFiles, size: formatBytes(MaxFileBytes, lang) };
  const { sending, send } = useSendFiles({
    sortieId,
    token,
    limits,
    onRefused,
  });
  return (
    <FileDrop
      hint={onlineOnly.tooltip ?? t("files.sendHint", limits)}
      isDisabled={onlineOnly.isDisabled === true}
      label={t("files.send")}
      onDrop={send}
      sending={sending}
    />
  );
}
