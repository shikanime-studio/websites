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
import { SortieWindow } from "./SortieWindow";

/** Asks for which sortie the photos are, and sends them to everyone on it. */
export function SendToSortie({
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
  const isOpen = shown === "sortie" && isReady && count > 0;
  const close = (open: boolean) => (open ? null : show(null));
  const title = t("sortie.title", { count });
  return (
    <>
      <Button
        aria-describedby={describedBy}
        isDisabled={!isReady || isBusy}
        {...off}
        label={t("export.sortie")}
        onClick={() => show("sortie")}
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
          header={<DialogHeader title={title} onOpenChange={close} />}
          content={
            <LayoutContent>
              {isOpen && <SortieWindow count={count} />}
            </LayoutContent>
          }
        />
      </Dialog>
    </>
  );
}
