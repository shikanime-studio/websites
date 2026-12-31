import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { UserPlus } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { ShareWindow } from "./ShareWindow";

/** Asks who else is in the open project, and whether it is synced. */
export function ShareProject() {
  const t = useWords();
  const isPhone = useIsPhone();
  const project = useAtomValue(openedProjectAtom);
  const [shown, show] = useWindowInAddress("modal");
  const isOpen = shown === "share" && project !== null;
  const close = (open: boolean) => (open ? null : show(null));
  const title = t("share.title", { name: project?.name ?? "" });
  const common = {
    icon: <UserPlus aria-hidden className="h-4 w-4" />,
    isDisabled: !project,
    label: t("share"),
    onClick: () => show("share"),
    size: "sm" as const,
    variant: "secondary" as const,
  };
  return (
    <>
      {isPhone ? <StudioIconButton {...common} /> : <Button {...common} />}
      <Dialog
        aria-label={title}
        isOpen={isOpen}
        onOpenChange={close}
        purpose="info"
        width={480}
      >
        <Layout
          header={<DialogHeader title={title} onOpenChange={close} />}
          content={
            <LayoutContent>
              {isOpen && <ShareWindow project={project} />}
            </LayoutContent>
          }
        />
      </Dialog>
    </>
  );
}
