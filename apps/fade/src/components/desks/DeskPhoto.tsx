import type { Desk } from "../../lib/desks/desk";
import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { StudioPicture, WarningIcon } from "@shikanime-studio/design";
import { Part } from "@shikanime-studio/foundation/loading/part";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { useNearby } from "../../hooks/photos/useNearby";
import { galleryFilesAtom } from "../../lib/photos/gallery-files-atom";
import { coverAtom, openedProjectAtom } from "../../lib/projects/project-atoms";
import { Thumbnail } from "../photos/Thumbnail";

/**
 * The photo that a workspace is at. Photos of a project that isn't open can't
 * be read without asking, so that one shows the first on its card.
 */
export function DeskPhoto({ desk }: { desk: Desk }) {
  const opened = useAtomValue(openedProjectAtom);
  const files = useAtomValue(galleryFilesAtom);
  const file =
    opened?.id === desk.project
      ? files.find(({ id }) => id === desk.at.photo)
      : undefined;
  return file ? <OnePhoto file={file} /> : <FromCard project={desk.project} />;
}

const Alone = { startIndex: 0, endIndex: 0 };

/** Small photos are only made for what says that it shows them. */
function OnePhoto({ file }: { file: FileItem }) {
  const files = useMemo(() => [file], [file]);
  useNearby({ files, range: Alone, beside: 0 });
  return (
    <Part failed={<WarningIcon />}>
      <Thumbnail fileItem={file} />
    </Part>
  );
}

function FromCard({ project }: { project: string }) {
  const cover = useAtomValue(coverAtom(project));
  const [first] = AsyncResult.getOrElse(cover, () => []);
  return (
    first && (
      <StudioPicture
        alt=""
        className="h-full w-full object-cover"
        src={first}
      />
    )
  );
}
