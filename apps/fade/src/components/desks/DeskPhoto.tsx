import type { Desk } from "../../lib/desks/desk";
import { useAtomValue } from "@effect/atom-react";
import { StudioPicture, WarningIcon } from "@shikanime-studio/design";
import { Part } from "@shikanime-studio/foundation/loading/part";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { copyOf } from "../../lib/desks/desk-copies";
import { galleryFilesAtom } from "../../lib/photos/gallery-files-atom";
import { coverAtom, openedProjectAtom } from "../../lib/projects/project-atoms";
import { Thumbnail } from "../photos/Thumbnail";

/**
 * The photo that a workspace is at. Photos of a project that isn't open can't
 * be read without asking, so that one shows the first on its card. So does one
 * that nobody was at since the page was loaded, as only the editor reads them.
 */
export function DeskPhoto({ desk }: { desk: Desk }) {
  const opened = useAtomValue(openedProjectAtom);
  const files = useAtomValue(galleryFilesAtom);
  const wasOpen = copyOf(desk.id) !== undefined;
  const file =
    wasOpen && opened?.id === desk.project
      ? files.find(({ id }) => id === desk.at.photo)
      : undefined;
  return file ? (
    <Part failed={<WarningIcon />}>
      <Thumbnail fileItem={file} />
    </Part>
  ) : (
    <FromCard project={desk.project} />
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
