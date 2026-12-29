import type { ProjectFolder } from "@shikanime-studio/vfs/drive";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { folderAtoms } from "../../lib/delivery/folder-atoms";
import { Panel } from "../pages/Panel";
import { AddToFolder } from "./AddToFolder";
import { FileList } from "./FileList";
import { FinishedPhotos } from "./FinishedPhotos";
import { FolderLinks } from "./FolderLinks";
import { FolderSilent } from "./FolderSilent";

/** What is in the folder, the finished photos first, and how to add to it. */
export function FolderFiles({
  folder,
  token,
}: {
  folder: ProjectFolder;
  token: string;
}) {
  const t = useWords();
  const atoms = folderAtoms(folder.id);
  const result = useAtomValue(atoms.files);
  const again = useAtomRefresh(atoms.files);
  // What was there stays on the screen while it is asked again.
  const found = AsyncResult.getOrElse(result, () => null);
  if (!found) {
    return AsyncResult.isFailure(result) ? (
      <FolderSilent onAgain={again} />
    ) : (
      <Panel label={t("files.title")}>
        <StudioLoading />
      </Panel>
    );
  }
  const { files, finished } = found;
  return (
    <>
      {finished.length > 0 ? (
        <FinishedPhotos files={finished} project={folder.id} />
      ) : null}
      <Panel
        aside={<span className="studio-label">{files.length}</span>}
        label={t("files.title")}
      >
        {files.length === 0 ? (
          <p className="text-secondary text-sm">{t("files.none")}</p>
        ) : (
          <FileList files={files} />
        )}
        <FolderLinks project={folder.id} />
        <p className="text-secondary text-xs">{t("files.who")}</p>
        <AddToFolder canAdd={folder.canAdd} project={folder.id} token={token} />
      </Panel>
    </>
  );
}
