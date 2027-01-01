import type { OffProps } from "@shikanime-studio/design";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useAtomValue } from "@effect/atom-react";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";
import {
  exportedItemsAtom,
  exportProgressAtom,
} from "../../lib/export/export-atoms";
import { LinkWindow } from "./LinkWindow";

/** Makes a link of Transfert, where anyone who has it gets the photos. */
export function SendWithLink({
  describedBy,
  isReady,
  off,
}: {
  describedBy: string | undefined;
  isReady: boolean;
  /** Greys it without a connection. */
  off: OffProps;
}) {
  const t = useWords();
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const count = useAtomValue(exportedItemsAtom).length;
  const [shown, show] = useWindowInAddress("modal");
  const isOpen = shown === "link" && isReady && count > 0;
  const close = (open: boolean) => (open ? null : show(null));
  const title = t("transfert.title", { count });
  return (
    <>
      <Button
        aria-describedby={describedBy}
        isDisabled={!isReady || isBusy}
        {...off}
        label={t("export.link")}
        onClick={() => show("link")}
        variant="secondary"
      />
      <Dialog
        aria-label={title}
        isOpen={isOpen}
        onOpenChange={close}
        purpose="form"
        width={480}
      >
        <Layout
          header={<DialogHeader onOpenChange={close} title={title} />}
          content={
            <LayoutContent>
              {isOpen && (
                <LinkWindow count={count} onClose={() => show(null)} />
              )}
            </LayoutContent>
          }
        />
      </Dialog>
    </>
  );
}
