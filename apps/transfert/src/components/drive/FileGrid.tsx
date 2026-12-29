import type { Entry } from "@shikanime-studio/vfs";
import type { ShownFile } from "../../lib/drive/drive-atoms";
import { useAtomValue } from "@effect/atom-react";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { PreviewLightbox } from "@shikanime-studio/preview";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { useChosen } from "../../hooks/drive/useChosen";
import { useWords } from "../../i18n/messages";
import { previewOf } from "../../lib/drive/addresses";
import { useDrivePlace } from "../../lib/drive/drive-place";
import { ChosenFiles } from "./ChosenFiles";
import { FileTile } from "./FileTile";

const nothing: ReadonlyMap<string, File> = new Map();

/** The files of a folder, to look at and to choose from. */
export function FileGrid({
  path,
  files,
  onRemove,
}: {
  /** The ids on the way to the folder, with `/` between. */
  path: string;
  files: readonly ShownFile[];
  onRemove: (entry: Entry) => void;
}) {
  const t = useWords();
  const { files: source, atoms } = useDrivePlace();
  const held = getOrElse(useAtomValue(atoms.held(path)), () => nothing);
  const [opened, open] = useWindowInAddress("open");
  const { chosen, choose, clear } = useChosen();
  const shown = useMemo(
    () =>
      files.map((file) => {
        const here = held.get(file.id);
        return { file, here, preview: previewOf(source, file, here) };
      }),
    [files, held, source],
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
        {shown.map(({ file, here, preview }) => (
          <FileTile
            file={file}
            held={here}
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
