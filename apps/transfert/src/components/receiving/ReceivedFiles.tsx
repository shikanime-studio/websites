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

type OpenTransfer = Extract<TransferMeta, { _tag: "open" }>;

interface ReceivedFilesProps {
  /** Of the link. */
  id: string;
  transfer: OpenTransfer;
}

const totalOf = (files: OpenTransfer["files"]) =>
  files.reduce((sum, file) => sum + file.size, 0);

/** What the sender says, then what it is and until when it is there. */
function About({ files, message, expiresAt }: OpenTransfer) {
  const t = useWords();
  const language = useLanguage();
  const day = useDay();
  const [first] = files;
  return (
    <>
      {message ? (
        <p className="border-border m-0 border-l-2 pl-3 break-words whitespace-pre-wrap">
          {message}
        </p>
      ) : null}
      <Text color="secondary">
        {t("receive.about", {
          what:
            files.length === 1
              ? (first?.filename ?? "")
              : t("receive.files", { count: files.length }),
          size: FileSize.format(totalOf(files), language),
          date: day(expiresAt),
        })}
      </Text>
    </>
  );
}

/** Saves the one file, or all of them together. */
function SaveButton({ id, transfer: { files, zip } }: ReceivedFilesProps) {
  const t = useWords();
  const language = useLanguage();
  const isOnline = useIsOnline();
  const [first] = files;
  const isOne = files.length === 1;
  const size = FileSize.format(totalOf(files), language);
  return (
    <Button
      href={`/api/t/${isOne ? (first?.id ?? id) : id}`}
      isDisabled={!isOnline || !(isOne || zip)}
      {...(!(isOne || zip) && { tooltip: t("receive.oneByOne") })}
      label={isOne ? t("receive.download") : t("receive.downloadAll", { size })}
      variant="primary"
      width="100%"
    />
  );
}

/** What someone was sent, to look at and to save. */
export function ReceivedFiles({ id, transfer }: ReceivedFilesProps) {
  const { files } = transfer;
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
  return (
    <>
      <About {...transfer} />
      <PreviewGallery columns={3} files={shown} onOpen={setLightbox} />
      <SaveButton id={id} transfer={transfer} />
      <PreviewLightbox
        files={shown}
        onOpen={setLightbox}
        open={opened === null ? null : Number(opened) - 1}
      />
    </>
  );
}
