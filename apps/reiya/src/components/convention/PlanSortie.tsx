import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";
import { isOver } from "../../lib/conventions";
import { PlanWindow } from "./PlanWindow";

/** Plans a sortie to a convention, over its page. */
export function PlanSortie({ convention }: { convention: ConventionType }) {
  const t = useWords();
  const [shown, show] = useWindowInAddress("modal");
  const today = new Date().toISOString().slice(0, 10);
  const isPast = isOver(convention.days, today);
  const isOpen = shown === "plan" && !isPast;
  const close = (open: boolean) => (open ? null : show(null));
  const title = t("convention.plan");
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        isDisabled={isPast}
        label={title}
        onClick={() => show("plan")}
        size="lg"
        variant="primary"
      />
      {isPast ? (
        <p className="text-secondary text-sm">{t("convention.over")}</p>
      ) : null}
      <Dialog
        aria-label={title}
        isOpen={isOpen}
        onOpenChange={close}
        purpose="form"
        width={480}
      >
        <Layout
          content={
            <LayoutContent>
              {isOpen && (
                <PlanWindow
                  convention={convention}
                  onClose={() => show(null)}
                />
              )}
            </LayoutContent>
          }
          header={<DialogHeader onOpenChange={close} title={title} />}
        />
      </Dialog>
    </div>
  );
}
