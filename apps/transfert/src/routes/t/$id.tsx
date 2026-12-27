import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import {
  formatBytes,
  PreviewGallery,
  PreviewLightbox,
} from "@shikanime-studio/preview";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Panel } from "../../components/Panel";
import { useWords } from "../../i18n/messages";
import { TRANSFER_TTL_DAYS } from "../../lib/transfert";
import { client } from "../../rpc/client";

export const Route = createFileRoute("/t/$id")({
  validateSearch: (search: { open?: unknown }): { open?: string } =>
    search.open === undefined ? {} : { open: String(search.open) },
  component: DownloadPage,
});

interface MetaFile {
  readonly id: string;
  readonly filename: string;
  readonly size: number;
}

function DownloadPage() {
  const { id } = Route.useParams();
  const t = useWords();
  const language = useLanguage();
  const [meta, setMeta] = useState<{
    files: ReadonlyArray<MetaFile>;
    live: boolean;
  } | null>(null);
  const [opened, open] = useWindowInAddress("open");
  const lightbox = opened === null ? null : Number(opened) - 1;
  const setLightbox = (index: number | null) => {
    open(index === null ? null : String(index + 1));
  };

  useEffect(() => {
    client
      .getTransferMeta({ id })
      .then(setMeta)
      .catch(() => setMeta({ files: [], live: false }));
  }, [id]);

  const files = useMemo(
    () =>
      meta?.files.map(({ id, filename, size }) => ({
        name: filename,
        size,
        source: `/api/t/${id}?preview`,
        downloadUrl: `/api/t/${id}`,
      })) ?? [],
    [meta],
  );
  const totalSize = useMemo(
    () => meta?.files.reduce((sum, file) => sum + file.size, 0) ?? 0,
    [meta],
  );

  return (
    <Panel
      label={t("receive.label")}
      title={
        meta === null
          ? "…"
          : meta.live
            ? t("receive.ready", { count: meta.files.length })
            : t("receive.expired")
      }
    >
      {meta?.live ? (
        <>
          <Text color="secondary">
            {t("receive.about", {
              what:
                meta.files.length === 1
                  ? (meta.files[0]?.filename ?? "")
                  : t("receive.files", { count: meta.files.length }),
              size: formatBytes(totalSize, language),
              days: TRANSFER_TTL_DAYS,
            })}
          </Text>
          <PreviewGallery columns={3} files={files} onOpen={setLightbox} />
          {meta.files.length > 1 ? (
            <Button
              href={`/api/t/${id}`}
              label={t("receive.downloadAll", {
                size: formatBytes(totalSize, language),
              })}
              variant="primary"
              width="100%"
            />
          ) : (
            <Button
              href={`/api/t/${meta.files[0]?.id ?? id}`}
              label={t("receive.download")}
              variant="primary"
              width="100%"
            />
          )}
        </>
      ) : meta !== null ? (
        <Text color="secondary">
          {t("receive.gone")}
        </Text>
      ) : null}
      <PreviewLightbox files={files} onOpen={setLightbox} open={lightbox} />
    </Panel>
  );
}
