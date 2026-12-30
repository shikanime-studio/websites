import type { Doing } from "../../lib/files/doing";
import type { Folder } from "../../lib/files/folder";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useState } from "react";
import { useAddFiles } from "../../hooks/files/useAddFiles";
import { useWords } from "../../i18n/messages";
import { folderAddress } from "../../lib/files/addresses";
import { AddingProgress } from "./AddingProgress";
import { EntryWindows } from "./EntryWindows";
import { FolderFiles } from "./FolderFiles";
import { FolderHeader } from "./FolderHeader";
import { FolderRow } from "./FolderRow";
import { RoomUsed } from "./RoomUsed";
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
  const open = path.at(-1);
  const addFiles = useAddFiles(open?.id);
  const [doing, setDoing] = useState<Doing | null>(null);
  const folders = entries.filter((entry) => entry.kind === "folder");
  const way = path.map(({ id }) => id);
  return (
    <div
      className="flex grow flex-col gap-6"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        addFiles([...event.dataTransfer.files]);
      }}
    >
      <FolderHeader
        folder={open?.id}
        onPick={addFiles}
        title={open?.name ?? t("files.top")}
      />
      <AddingProgress />
      <WaitingHere />
      {folders.length > 0 ? (
        <ul
          aria-label={t("files.folders")}
          className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4"
        >
          {folders.map((folder) => (
            <FolderRow
              folder={folder}
              href={folderAddress([...way, folder.id])}
              key={folder.id}
              onDo={setDoing}
            />
          ))}
        </ul>
      ) : null}
      <FolderFiles
        address={address}
        files={entries.filter((entry) => entry.kind === "file")}
        onDo={setDoing}
      />
      {entries.length === 0 ? (
        <EmptyState
          description={t("files.emptyBody")}
          title={t("files.emptyTitle")}
        />
      ) : null}
      <RoomUsed />
      <EntryWindows doing={doing} onDone={() => setDoing(null)} path={path} />
    </div>
  );
}
