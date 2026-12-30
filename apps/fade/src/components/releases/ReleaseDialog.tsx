import type { ListedRelease } from "../../lib/releases/release-atoms";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { useReleaseWords } from "../../hooks/releases/useReleaseWords";
import { useWords } from "../../i18n/messages";
import { ReleaseActions } from "./ReleaseActions";
import { ReleaseLinks } from "./ReleaseLinks";
import { ReleaseName } from "./ReleaseName";
import { ReleasePhotos } from "./ReleasePhotos";

/** A release as it was, and what can be done with it. */
export function ReleaseDialog({
  listed,
  onClose,
}: {
  listed: ListedRelease | undefined;
  onClose: () => void;
}) {
  const t = useWords();
  const words = useReleaseWords();
  const release = listed?.release;
  const close = (isOpen: boolean) => (isOpen ? null : onClose());
  const title = release ? words.title(release) : t("releases");
  return (
    <Dialog
      aria-label={title}
      isOpen={release !== undefined}
      width={640}
      onOpenChange={close}
    >
      {listed && release && (
        <Layout
          header={<DialogHeader title={title} onOpenChange={close} />}
          content={
            <LayoutContent>
              <div className="flex flex-col gap-5">
                <ReleasePhotos release={release} />
                <ReleaseLinks links={listed.links} />
                <ReleaseName key={release.id} release={release} />
              </div>
            </LayoutContent>
          }
          footer={
            <LayoutFooter>
              <ReleaseActions release={release} />
            </LayoutFooter>
          }
        />
      )}
    </Dialog>
  );
}
