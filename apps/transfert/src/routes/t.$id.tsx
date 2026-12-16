import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import {
  FileIcon,
  formatBytes,
  PreviewLightbox,
} from "@shikanime-studio/preview";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { client } from "../lib/api-client";
import { TRANSFER_TTL_DAYS } from "../lib/transfert";

export const Route = createFileRoute("/t/$id")({
  component: DownloadPage,
});

interface MetaFile {
  readonly id: string;
  readonly filename: string;
  readonly size: number;
  readonly image: boolean;
}

function DownloadPage() {
  const { id } = Route.useParams();
  const [meta, setMeta] = useState<{
    files: ReadonlyArray<MetaFile>;
    live: boolean;
  } | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);

  useEffect(() => {
    client
      .getTransferMeta({ id })
      .then(setMeta)
      .catch(() => setMeta({ files: [], live: false }));
  }, [id]);

  const imageUrls = useMemo(
    () => meta?.files.filter((file) => file.image) ?? [],
    [meta],
  );
  const totalSize = useMemo(
    () => meta?.files.reduce((sum, file) => sum + file.size, 0) ?? 0,
    [meta],
  );

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-16">
      <div className="flex flex-col items-center gap-4 text-center">
        <Heading level={1} type="display-2" className="font-display">
          {meta === null
            ? "…"
            : meta.live
              ? meta.files.length === 1
                ? "Download ready"
                : `${String(meta.files.length)} files ready`
              : "Link expired"}
        </Heading>
        {meta?.live ? (
          <>
            <Text color="secondary">
              {`${meta.files.length === 1 ? (meta.files[0]?.filename ?? "") : `${String(meta.files.length)} files`} · ${formatBytes(totalSize)} · expires in ${String(TRANSFER_TTL_DAYS)} days`}
            </Text>
            <div className="grid w-full grid-cols-3 gap-2">
              {meta.files.map((file) =>
                file.image ? (
                  <button
                    className="bg-surface relative aspect-square overflow-hidden rounded-lg"
                    key={file.id}
                    onClick={() => {
                      const imageIndex = imageUrls.findIndex(
                        (image) => image.id === file.id,
                      );
                      setLightbox(imageIndex);
                    }}
                    type="button"
                  >
                    <img
                      alt={file.filename}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      src={`/api/t/${file.id}`}
                    />
                  </button>
                ) : (
                  <a
                    className="bg-surface flex aspect-square flex-col items-center justify-center gap-1 rounded-lg"
                    href={`/api/t/${file.id}`}
                    key={file.id}
                  >
                    <FileIcon className="h-8 w-8 opacity-60" />
                    <span className="w-full truncate px-1 text-xs">
                      {file.filename}
                    </span>
                    <span className="text-secondary text-xs">
                      {formatBytes(file.size)}
                    </span>
                  </a>
                ),
              )}
            </div>
            {meta.files.length > 1 ? (
              <Button
                href={`/api/t/${id}`}
                label={`Download all · ${formatBytes(totalSize)}`}
                variant="primary"
                className="w-full"
              />
            ) : (
              <Button
                href={`/api/t/${meta.files[0]?.id ?? id}`}
                label="Download"
                variant="primary"
                className="w-full"
              />
            )}
          </>
        ) : meta !== null ? (
          <Text color="secondary">
            The files were deleted or the link has expired.
          </Text>
        ) : null}
      </div>
      <PreviewLightbox
        alt="Transfer preview"
        images={imageUrls.map((file) => `/api/t/${file.id}`)}
        onOpen={setLightbox}
        open={lightbox}
      />
    </div>
  );
}
