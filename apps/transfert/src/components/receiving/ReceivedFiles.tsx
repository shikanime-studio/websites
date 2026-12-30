import type { TransferMeta } from "@shikanime-studio/transfert-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useIsOnline } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { PreviewGallery, PreviewLightbox } from "@shikanime-studio/preview";
import { FileSize } from "@shikanime-studio/std";
import { useMemo } from "react";
import { useDay } from "../../hooks/useDay";
import { useWords } from "../../i18n/messages";

interface ReceivedFilesProps {
  /** Of the link. */
  id: string;
  transfer: Extract<TransferMeta, { _tag: "open" }>;
}

/** What someone was sent, to look at and to save. */
export function ReceivedFiles({
  id,
  transfer: { files, message, expiresAt },
}: ReceivedFilesProps) {
  const t = useWords();
  const language = useLanguage();
  const day = useDay();
  const isOnline = useIsOnline();
  const [opened, open] = useWindowInAddress("open");
  const setLightbox = (index: number | null) => {
    open(index === null ? null : String(index + 1));
  };
  const shown = useMemo(
    () =>
      files.map(({ id, filename, size }) => ({
        name: filename,
        size,
        source: `/api/t/${id}?preview`,
        downloadUrl: `/api/t/${id}`,
      })),
    [files],
  );
  const size = FileSize.format(
    files.reduce((sum, file) => sum + file.size, 0),
    language,
  );
  const [first] = files;
  const isOne = files.length === 1;

  return (
    <>
      {message ? (
        <p className="border-border m-0 border-l-2 pl-3 break-words whitespace-pre-wrap">
          {message}
        </p>
      ) : null}
      <Text color="secondary">
        {t("receive.about", {
          what: isOne
            ? (first?.filename ?? "")
            : t("receive.files", { count: files.length }),
          size,
          date: day(expiresAt),
        })}
      </Text>
      <PreviewGallery columns={3} files={shown} onOpen={setLightbox} />
      <Button
        href={`/api/t/${isOne ? (first?.id ?? id) : id}`}
        isDisabled={!isOnline}
        label={
          isOne ? t("receive.download") : t("receive.downloadAll", { size })
        }
        variant="primary"
        width="100%"
      />
      <PreviewLightbox
        files={shown}
        onOpen={setLightbox}
        open={opened === null ? null : Number(opened) - 1}
      />
    </>
  );
}
