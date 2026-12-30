import type { ProjectFolder } from "@shikanime-studio/vfs/drive";
import type { DriveFolder } from "../../lib/projects/place";
import { DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Root } from "@shikanime-studio/vfs/server";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { sharedDrive } from "../../lib/drive/drives";
import { FolderPicker } from "./FolderPicker";
import { SharedList } from "./SharedList";

/** The projects, and then the folders of the one that is opened. */
export function SharedProjects({
  onClose,
  onPick,
}: {
  readonly onClose: () => void;
  readonly onPick: (folder: DriveFolder) => Promise<void>;
}) {
  const t = useWords();
  const [opened, setOpened] = useState<ProjectFolder | null>(null);
  const title = t("add.shared");
  if (opened) {
    const { id: shared, name } = opened;
    return (
      <FolderPicker
        above={{ name: t("shared"), open: () => setOpened(null) }}
        drive={sharedDrive(shared)}
        onClose={onClose}
        onPick={onPick}
        title={title}
        top={{ drive: Root, shared, name }}
      />
    );
  }
  return (
    <Layout
      header={
        <DialogHeader
          title={title}
          onOpenChange={(open) => (open ? null : onClose())}
        />
      }
      content={
        <LayoutContent>
          <SharedList onOpen={setOpened} />
        </LayoutContent>
      }
    />
  );
}
