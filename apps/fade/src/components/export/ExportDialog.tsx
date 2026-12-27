import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { StudioLoading } from "@shikanime-studio/design";
import { useNavigate } from "@tanstack/react-router";
import { Suspense } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useModal } from "../../hooks/useModal";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { ExportSection } from "./ExportSection";

/** The export over the photo. A phone has it under the photo, as a workspace. */
export function ExportDialog() {
  const t = useWords();
  const { modal } = useModal();
  const { workspace } = useWorkspace();
  const { selectedFile } = useGallery();
  const isPhone = useIsPhone();
  const navigate = useNavigate();
  const isAsked = modal === "export" || (!isPhone && workspace === "export");
  const isOpen = isAsked && selectedFile !== undefined;

  const close = () => {
    void navigate({
      to: "/",
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        modal: undefined,
        workspace: workspace === "export" ? undefined : workspace,
      }),
    });
  };

  return (
    <Dialog
      aria-label={t("export")}
      isOpen={isOpen}
      width={400}
      onOpenChange={(open) => (open ? null : close())}
    >
      {isOpen && (
        <Layout
          header={
            <DialogHeader
              title={t("export")}
              onOpenChange={(open) => (open ? null : close())}
            />
          }
          content={
            <LayoutContent>
              <div
                role="group"
                aria-label={t("workspace.tools", {
                  workspace: t("workspace.export"),
                })}
              >
                <Suspense fallback={<StudioLoading />}>
                  <ExportSection />
                </Suspense>
              </div>
            </LayoutContent>
          }
        />
      )}
    </Dialog>
  );
}
