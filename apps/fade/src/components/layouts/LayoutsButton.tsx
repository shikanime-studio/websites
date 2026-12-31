import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useAtom } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { LayoutDashboard } from "lucide-react";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { KeyAttribute } from "../../lib/pointing/whereabouts";
import { isChoosingLayoutAtom } from "../../lib/workspace/layout-atoms";
import { Layouts } from "./Layouts";

/** Opens the window with the layouts of this place, if it has panels at all. */
export function LayoutsButton() {
  const t = useWords();
  const { panels } = usePanels();
  const [isOpen, setIsOpen] = useAtom(isChoosingLayoutAtom);
  return (
    <>
      <StudioIconButton
        {...{ [KeyAttribute]: "layouts" }}
        icon={<LayoutDashboard />}
        // The preview is one, and has nothing to be arranged with alone.
        isDisabled={panels.length < 2}
        label={t("layouts")}
        size="sm"
        variant="ghost"
        onClick={() => setIsOpen(true)}
      />
      <Dialog
        aria-label={t("layouts")}
        isOpen={isOpen}
        maxHeight="90dvh"
        width={760}
        onOpenChange={setIsOpen}
      >
        {isOpen && (
          <Layout
            header={
              <DialogHeader title={t("layouts")} onOpenChange={setIsOpen} />
            }
            content={
              <LayoutContent>
                <Layouts onChoose={() => setIsOpen(false)} />
              </LayoutContent>
            }
          />
        )}
      </Dialog>
    </>
  );
}
