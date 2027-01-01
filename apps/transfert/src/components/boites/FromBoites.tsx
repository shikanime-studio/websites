import type { FileEntry } from "@shikanime-studio/vfs";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useWords } from "../../i18n/messages";
import { Top } from "../../lib/boites/picking";
import { BoitesFiles } from "./BoitesFiles";

/** The button that opens the files someone keeps in Boites. */
export function FromBoites({
  onPick,
}: {
  readonly onPick: (files: readonly FileEntry[]) => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const [way, open] = useWindowInAddress("boites");
  const onOpenChange = (isOpen: boolean) => open(isOpen ? Top : null);
  return (
    <>
      <Button
        label={t("pick.open")}
        onClick={() => open(Top)}
        variant="secondary"
        width="100%"
        {...onlineOnly}
      />
      <Dialog isOpen={way !== null} onOpenChange={onOpenChange}>
        <Layout
          content={
            <LayoutContent>
              {way === null ? null : (
                <BoitesFiles
                  onOpen={open}
                  onPick={(files) => {
                    onPick(files);
                    open(null);
                  }}
                  way={way}
                />
              )}
            </LayoutContent>
          }
          header={
            <DialogHeader onOpenChange={onOpenChange} title={t("pick.title")} />
          }
        />
      </Dialog>
    </>
  );
}
