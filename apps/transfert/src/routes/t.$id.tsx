import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import {
  formatBytes,
  PreviewGallery,
  PreviewLightbox,
} from "@shikanime-studio/preview";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Panel } from "../components/Panel";
import { client } from "../lib/api-client";
import { TRANSFER_TTL_DAYS } from "../lib/transfert";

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
      label="Receive files"
      title={
        meta === null
          ? "…"
          : meta.live
            ? meta.files.length === 1
              ? "Download ready"
              : `${String(meta.files.length)} files ready`
            : "Link expired"
      }
    >
      {meta?.live ? (
        <>
          <Text color="secondary">
            {`${meta.files.length === 1 ? (meta.files[0]?.filename ?? "") : `${String(meta.files.length)} files`} · ${formatBytes(totalSize)} · expires in ${String(TRANSFER_TTL_DAYS)} days`}
          </Text>
          <PreviewGallery columns={3} files={files} onOpen={setLightbox} />
          {meta.files.length > 1 ? (
            <Button
              href={`/api/t/${id}`}
              label={`Download all · ${formatBytes(totalSize)}`}
              variant="primary"
              width="100%"
            />
          ) : (
            <Button
              href={`/api/t/${meta.files[0]?.id ?? id}`}
              label="Download"
              variant="primary"
              width="100%"
            />
          )}
        </>
      ) : meta !== null ? (
        <Text color="secondary">
          The files were deleted or the link has expired.
        </Text>
      ) : null}
      <PreviewLightbox files={files} onOpen={setLightbox} open={lightbox} />
    </Panel>
  );
}
