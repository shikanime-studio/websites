import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useIsOnline } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { PreviewGallery, PreviewLightbox } from "@shikanime-studio/preview";
import { FileSize } from "@shikanime-studio/std";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { Panel } from "../../components/pages/Panel";
import { useWords } from "../../i18n/messages";
import { transferAtom } from "../../lib/transfers-atoms";
import { TRANSFER_TTL_DAYS } from "../../lib/transfert";

export const Route = createFileRoute("/t/$id")({
  validateSearch: (search: { open?: unknown }): { open?: string } =>
    search.open === undefined ? {} : { open: String(search.open) },
  component: DownloadPage,
});

function DownloadPage() {
  const { id } = Route.useParams();
  const t = useWords();
  const language = useLanguage();
  const read = useAtomValue(transferAtom(id));
  const meta = getOrElse(read, () => null);
  const isOnline = useIsOnline();
  const [opened, open] = useWindowInAddress("open");
  const lightbox = opened === null ? null : Number(opened) - 1;
  const setLightbox = (index: number | null) => {
    open(index === null ? null : String(index + 1));
  };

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
          ? isFailure(read)
            ? t("receive.unknown")
            : null
          : meta.live
            ? meta.title || t("receive.ready", { count: meta.files.length })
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
              size: FileSize.format(totalSize, language),
              days: TRANSFER_TTL_DAYS,
            })}
          </Text>
          <PreviewGallery columns={3} files={files} onOpen={setLightbox} />
          {meta.files.length > 1 ? (
            <Button
              href={`/api/t/${id}`}
              isDisabled={!isOnline}
              label={t("receive.downloadAll", {
                size: FileSize.format(totalSize, language),
              })}
              variant="primary"
              width="100%"
            />
          ) : (
            <Button
              href={`/api/t/${meta.files[0]?.id ?? id}`}
              isDisabled={!isOnline}
              label={t("receive.download")}
              variant="primary"
              width="100%"
            />
          )}
        </>
      ) : meta !== null ? (
        <Text color="secondary">{t("receive.gone")}</Text>
      ) : isFailure(read) ? (
        <Text color="secondary">{t("receive.noAnswer")}</Text>
      ) : null}
      <PreviewLightbox files={files} onOpen={setLightbox} open={lightbox} />
    </Panel>
  );
}
