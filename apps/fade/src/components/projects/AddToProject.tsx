import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { Plus } from "lucide-react";
import { useAddPhotos } from "../../hooks/projects/useAddPhotos";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { AddPhotos } from "./AddPhotos";

/** Asks where more photos of the open project come from. */
export function AddToProject() {
  const t = useWords();
  const isPhone = useIsPhone();
  const project = useAtomValue(openedProjectAtom);
  const { add, isAdding } = useAddPhotos();
  const [shown, show] = useWindowInAddress("modal");
  const isOpen = shown === "add" && project !== null;
  const common = {
    icon: <Plus aria-hidden className="h-4 w-4" />,
    isDisabled: !project || isAdding,
    label: t("add"),
    onClick: () => show("add"),
    size: "sm" as const,
    variant: "secondary" as const,
  };
  return (
    <>
      {isPhone ? <StudioIconButton {...common} /> : <Button {...common} />}
      <Dialog
        aria-label={t("add")}
        isOpen={isOpen}
        onOpenChange={(open) => (open ? null : show(null))}
        purpose="info"
        width={420}
      >
        <Layout
          header={
            <DialogHeader
              title={t("add")}
              onOpenChange={(open) => (open ? null : show(null))}
            />
          }
          content={
            <LayoutContent>
              <div className="flex flex-col gap-3">
                {/* Closed, it would still put what can't be used here behind the
                    warning sign. */}
                {isOpen && (
                  <AddPhotos
                    isDisabled={isAdding}
                    onPick={(picked) => {
                      show(null);
                      void add(picked);
                    }}
                  />
                )}
                <Text type="supporting">{t("add.copies")}</Text>
              </div>
            </LayoutContent>
          }
        />
      </Dialog>
    </>
  );
}
