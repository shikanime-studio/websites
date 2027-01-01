import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useAtom } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { LayoutDashboard } from "lucide-react";
import { useKeyTip } from "../../hooks/shortcuts/useKeyTip";
import { useWords } from "../../i18n/messages";
import { isShowingDesksAtom } from "../../lib/desks/desk-atoms";
import { KeyAttribute } from "../../lib/pointing/marks";
import { Desks } from "./Desks";

/** Opens the window with all workspaces. */
export function DesksButton() {
  const t = useWords();
  const tip = useKeyTip();
  const [isOpen, setIsOpen] = useAtom(isShowingDesksAtom);
  return (
    <>
      <StudioIconButton
        {...{ [KeyAttribute]: "workspaces" }}
        icon={<LayoutDashboard />}
        label={t("workspaces")}
        tooltip={tip("nextLayout", t("workspaces"))}
        size="sm"
        variant="ghost"
        onClick={() => setIsOpen(true)}
      />
      <Dialog
        aria-label={t("workspaces")}
        isOpen={isOpen}
        maxHeight="90dvh"
        width={760}
        onOpenChange={setIsOpen}
      >
        {isOpen && (
          <Layout
            header={
              <DialogHeader title={t("workspaces")} onOpenChange={setIsOpen} />
            }
            content={
              <LayoutContent>
                <Desks onChoose={() => setIsOpen(false)} />
              </LayoutContent>
            }
          />
        )}
      </Dialog>
    </>
  );
}
