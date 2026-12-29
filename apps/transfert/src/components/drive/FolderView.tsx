import type { Entry } from "@shikanime-studio/vfs";
import type { Folder } from "../../lib/drive/drive-atoms";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useState } from "react";
import { useAddFiles } from "../../hooks/drive/useAddFiles";
import { useWords } from "../../i18n/messages";
import { useDrivePlace } from "../../lib/drive/drive-place";
import { AddingProgress } from "./AddingProgress";
import { DriveUsage } from "./DriveUsage";
import { FileGrid } from "./FileGrid";
import { FolderHeader } from "./FolderHeader";
import { FolderList } from "./FolderList";
import { RemoveEntry } from "./RemoveEntry";
import { WaitingHere } from "./WaitingHere";

/** What is in a folder. Files can be dropped anywhere on it. */
export function FolderView({
  address,
  folder: { entries, path },
}: {
  /** The ids on the way to it, with `/` between. */
  address: string;
  folder: Folder;
}) {
  const t = useWords();
  const { canAdd, title } = useDrivePlace();
  const open = path.at(-1);
  const adding = useAddFiles(open?.id);
  const [removing, setRemoving] = useState<Entry | null>(null);
  return (
    <div
      className="flex flex-col gap-6"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        if (adding.canAdd) adding.addFiles([...event.dataTransfer.files]);
      }}
    >
      <FolderHeader
        folder={open?.id}
        onPick={adding.addFiles}
        title={open?.name ?? title ?? t("drive.yourFiles")}
      />
      <AddingProgress />
      <WaitingHere />
      <FolderList
        folders={entries.filter((entry) => entry.kind === "folder")}
        onRemove={setRemoving}
        way={path.map(({ id }) => id)}
      />
      <FileGrid
        files={entries.filter((entry) => entry.kind === "file")}
        onRemove={setRemoving}
        path={address}
      />
      {entries.length === 0 ? (
        <EmptyState
          description={t(canAdd ? "drive.emptyBody" : "projects.onlyLook")}
          title={t("drive.emptyTitle")}
        />
      ) : null}
      <DriveUsage />
      <RemoveEntry entry={removing} onClose={() => setRemoving(null)} />
    </div>
  );
}
