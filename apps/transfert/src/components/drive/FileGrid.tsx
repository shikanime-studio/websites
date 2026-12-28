import type { Entry, FileEntry } from "@shikanime-studio/vfs";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { PreviewLightbox } from "@shikanime-studio/preview";
import { useMemo } from "react";
import { useChosen } from "../../hooks/drive/useChosen";
import { useWords } from "../../i18n/messages";
import { previewOf } from "../../lib/drive/addresses";
import { useDrivePlace } from "../../lib/drive/drive-place";
import { ChosenFiles } from "./ChosenFiles";
import { FileTile } from "./FileTile";

/** The files of a folder, to look at and to choose from. */
export function FileGrid({
  files,
  onRemove,
}: {
  files: readonly FileEntry[];
  onRemove: (entry: Entry) => void;
}) {
  const t = useWords();
  const { files: source } = useDrivePlace();
  const [opened, open] = useWindowInAddress("open");
  const { chosen, choose, clear } = useChosen();
  const shown = useMemo(
    () => files.map((file) => ({ file, preview: previewOf(source, file) })),
    [files, source],
  );
  const previews = useMemo(() => shown.map(({ preview }) => preview), [shown]);
  const index = files.findIndex(({ id }) => id === opened);
  if (files.length === 0) return null;
  return (
    <>
      <ul
        aria-label={t("drive.files")}
        className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4"
      >
        {shown.map(({ file, preview }) => (
          <FileTile
            file={file}
            isChosen={chosen.has(file.id)}
            key={file.id}
            onChoose={(isChosen) => choose(file.id, isChosen)}
            onOpen={() => open(file.id)}
            onRemove={onRemove}
            preview={preview}
          />
        ))}
      </ul>
      <ChosenFiles
        files={files.filter(({ id }) => chosen.has(id))}
        onClear={clear}
      />
      <PreviewLightbox
        files={previews}
        onOpen={(at) => open(at === null ? null : (files[at]?.id ?? null))}
        open={index < 0 ? null : index}
      />
    </>
  );
}
