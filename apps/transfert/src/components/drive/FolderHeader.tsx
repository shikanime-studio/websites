import { StudioPageHeader } from "@shikanime-studio/design";
import { AddFiles } from "./AddFiles";
import { NewFolder } from "./NewFolder";
import { OpenInFade } from "./OpenInFade";

/** The name of a folder, and what can be done in it. */
export function FolderHeader({
  folder,
  title,
  onPick,
}: {
  folder: string | undefined;
  title: string;
  onPick: (files: readonly File[]) => void;
}) {
  return (
    <StudioPageHeader
      actions={
        <>
          <OpenInFade />
          <NewFolder folder={folder} />
          <AddFiles onPick={onPick} />
        </>
      }
      title={title}
    />
  );
}
