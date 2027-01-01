import type { Doing } from "../../lib/files/doing";
import type { ShownFile } from "../../lib/files/folder";
import { useAtomValue } from "@effect/atom-react";
import { StudioLongList } from "@shikanime-studio/design/list";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { PreviewLightbox } from "@shikanime-studio/preview";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { useWords } from "../../i18n/messages";
import { EntryAttribute, previewOf } from "../../lib/files/addresses";
import { heldAtom } from "../../lib/files/files-atoms";
import { viewAtom } from "../../lib/files/view";
import { FileLine } from "./FileLine";
import { FileTile } from "./FileTile";

/** What shows one file, and how they are set out. */
const views = {
  pictures: {
    File: FileTile,
    className: "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4",
  },
  list: { File: FileLine, className: "flex flex-col" },
} as const;

const nothing: ReadonlyMap<string, File> = new Map();

/** Each file with what this device holds of it, and how it is previewed. */
function useShown(address: string, files: readonly ShownFile[]) {
  const held = getOrElse(useAtomValue(heldAtom(address)), () => nothing);
  const shown = useMemo(
    () =>
      files.map((file) => {
        const here = held.get(file.id);
        return { file, here, preview: previewOf(file, here) };
      }),
    [files, held],
  );
  const previews = useMemo(() => shown.map(({ preview }) => preview), [shown]);
  return { shown, previews };
}

/** The files of a folder, to look at. */
export function FolderFiles({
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
  const { shown, previews } = useShown(address, files);
  const { File: Shown, className } = views[useAtomValue(viewAtom)];
  const [opened, open] = useWindowInAddress("open");
  const index = files.findIndex(
    ({ id, there }) => opened !== null && (id === opened || there === opened),
  );
  if (files.length === 0) return null;
  return (
    <>
      <StudioLongList
        aria-label={t("files.files")}
        className={`m-0 list-none p-0 ${className}`}
        items={shown}
        keyOf={({ file }) => file.id}
        mark={{ by: EntryAttribute, as: ({ file }) => file.there ?? file.id }}
      >
        {({ file, here, preview }, place) => (
          <Shown
            file={file}
            held={here}
            onDo={onDo}
            onOpen={() => open(file.id)}
            place={place}
            preview={preview}
          />
        )}
      </StudioLongList>
      <PreviewLightbox
        files={previews}
        onOpen={(at) => open(at === null ? null : (files[at]?.id ?? null))}
        open={index < 0 ? null : index}
      />
    </>
  );
}
