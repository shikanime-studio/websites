import type { Doing } from "../../lib/files/doing";
import type { ShownFile } from "../../lib/files/folder";
import { useAtomValue } from "@effect/atom-react";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { PreviewLightbox } from "@shikanime-studio/preview";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { useWords } from "../../i18n/messages";
import { previewOf } from "../../lib/files/addresses";
import { heldAtom } from "../../lib/files/files-atoms";
import { FileTile } from "./FileTile";

const nothing: ReadonlyMap<string, File> = new Map();

/** The files of a folder, to look at. */
export function FileGrid({
  address,
  files,
  onDo,
}: {
  /** The ids on the way to the folder, with `/` between. */
  address: string;
  files: readonly ShownFile[];
  onDo: (doing: Doing) => void;
}) {
  const t = useWords();
  const held = getOrElse(useAtomValue(heldAtom(address)), () => nothing);
  const [opened, open] = useWindowInAddress("open");
  const shown = useMemo(
    () =>
      files.map((file) => {
        const here = held.get(file.id);
        return { file, here, preview: previewOf(file, here) };
      }),
    [files, held],
  );
  const previews = useMemo(() => shown.map(({ preview }) => preview), [shown]);
  const index = files.findIndex(({ id }) => id === opened);
  if (files.length === 0) return null;
  return (
    <>
      <ul
        aria-label={t("files.files")}
        className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4"
      >
        {shown.map(({ file, here, preview }) => (
          <FileTile
            file={file}
            held={here}
            key={file.id}
            onDo={onDo}
            onOpen={() => open(file.id)}
            preview={preview}
          />
        ))}
      </ul>
      <PreviewLightbox
        files={previews}
        onOpen={(at) => open(at === null ? null : (files[at]?.id ?? null))}
        open={index < 0 ? null : index}
      />
    </>
  );
}
