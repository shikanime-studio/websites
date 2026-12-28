import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { FolderPlus } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { useDrivePlace } from "../../lib/drive/drive-place";
import { NewFolderForm } from "./NewFolderForm";

/** Asks for a name in a window, and makes a folder in the open one. */
export function NewFolder({ folder }: { folder: string | undefined }) {
  const t = useWords();
  const { canAdd } = useDrivePlace();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        icon={<FolderPlus className="size-4" />}
        isDisabled={!canAdd}
        label={t("drive.newFolder")}
        onClick={() => setIsOpen(true)}
        variant="secondary"
      />
      <Dialog isOpen={isOpen} onOpenChange={setIsOpen}>
        <Layout
          content={
            <LayoutContent>
              {isOpen ? (
                <NewFolderForm
                  folder={folder}
                  onMade={() => setIsOpen(false)}
                />
              ) : null}
            </LayoutContent>
          }
          header={
            <DialogHeader
              onOpenChange={setIsOpen}
              title={t("drive.newFolder")}
            />
          }
        />
      </Dialog>
    </>
  );
}
