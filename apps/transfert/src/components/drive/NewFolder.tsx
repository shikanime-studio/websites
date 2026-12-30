import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { FolderPlus } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { useDrivePlace } from "../../lib/drive/drive-place";
import { NewFolderForm } from "./NewFolderForm";

/** Asks for a name in a window, and makes a folder in the open one. */
export function NewFolder({ folder }: { folder: string | undefined }) {
  const t = useWords();
  const { canAdd } = useDrivePlace();
  const [made, open] = useWindowInAddress("new");
  const isOpen = canAdd && made === "folder";
  const onOpenChange = (isNowOpen: boolean) =>
    open(isNowOpen ? "folder" : null);
  return (
    <>
      <Button
        icon={<FolderPlus className="size-4" />}
        isDisabled={!canAdd}
        label={t("drive.newFolder")}
        onClick={() => open("folder")}
        variant="secondary"
      />
      <Dialog isOpen={isOpen} onOpenChange={onOpenChange}>
        <Layout
          content={
            <LayoutContent>
              {isOpen ? (
                <NewFolderForm folder={folder} onMade={() => open(null)} />
              ) : null}
            </LayoutContent>
          }
          header={
            <DialogHeader
              onOpenChange={onOpenChange}
              title={t("drive.newFolder")}
            />
          }
        />
      </Dialog>
    </>
  );
}
