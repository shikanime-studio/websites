import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useAtom } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { LayoutDashboard } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { isChoosingLayoutAtom } from "../../lib/workspace/layout-atoms";
import { Layouts } from "./Layouts";

/** Opens the window with the layouts of this place. */
export function LayoutsButton() {
  const t = useWords();
  const [isOpen, setIsOpen] = useAtom(isChoosingLayoutAtom);
  return (
    <>
      <StudioIconButton
        icon={<LayoutDashboard className="h-4.5 w-4.5" />}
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
