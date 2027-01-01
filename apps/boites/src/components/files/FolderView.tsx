import type { ReactNode } from "react";
import type { Doing } from "../../lib/files/doing";
import type { Folder, ShownFolder } from "../../lib/files/folder";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StudioLongList } from "@shikanime-studio/design/list";
import { useAddFiles } from "../../hooks/files/useAddFiles";
import { useDoing } from "../../hooks/files/useDoing";
import { useWords } from "../../i18n/messages";
import { folderAddress } from "../../lib/files/addresses";
import { AddingProgress } from "./AddingProgress";
import { EntryWindows } from "./EntryWindows";
import { FolderFiles } from "./FolderFiles";
import { FolderHeader } from "./FolderHeader";
import { FolderRow } from "./FolderRow";
import { RoomUsed } from "./RoomUsed";
import { WaitingHere } from "./WaitingHere";

/** Takes the files that are dropped anywhere on it. */
function DropArea({
  children,
  onDrop,
}: {
  children: ReactNode;
  onDrop: (files: File[]) => void;
}) {
  return (
    <div
      className="flex grow flex-col gap-6"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onDrop([...event.dataTransfer.files]);
      }}
    >
      {children}
    </div>
  );
}

function Folders({
  folders,
  onDo,
  way,
}: {
  folders: readonly ShownFolder[];
  onDo: (doing: Doing) => void;
  /** The ids of the folders on the way to them. */
  way: readonly string[];
}) {
  const t = useWords();
  if (folders.length === 0) return null;
  return (
    <StudioLongList
      aria-label={t("files.folders")}
      className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4"
      items={folders}
      keyOf={({ id }) => id}
    >
      {(folder, place) => (
        <FolderRow
          folder={folder}
          href={folderAddress([...way, folder.id])}
          onDo={onDo}
          place={place}
        />
      )}
    </StudioLongList>
  );
}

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
  const { doing, start, stop } = useDoing(entries);
  return (
    <DropArea onDrop={addFiles}>
      <FolderHeader
        folder={open?.id}
        onPick={addFiles}
        title={open?.name ?? t("files.top")}
      />
      <AddingProgress />
      <WaitingHere />
      <Folders
        folders={entries.filter((entry) => entry.kind === "folder")}
        onDo={start}
        way={path.map(({ id }) => id)}
      />
      <FolderFiles
        address={address}
        files={entries.filter((entry) => entry.kind === "file")}
        onDo={start}
      />
      {entries.length === 0 ? (
        <EmptyState
          description={t("files.emptyBody")}
          title={t("files.emptyTitle")}
        />
      ) : null}
      <RoomUsed />
      <EntryWindows doing={doing} onDone={stop} path={path} />
    </DropArea>
  );
}
