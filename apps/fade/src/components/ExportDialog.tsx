import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useNavigate } from "@tanstack/react-router";
import { Suspense } from "react";
import { useGallery } from "../hooks/useGallery";
import { useIsPhone } from "../hooks/useIsPhone";
import { useModal } from "../hooks/useModal";
import { useWorkspace } from "../hooks/useWorkspace";
import { ExportSection } from "./ExportSection";

/** The export over the photo. A phone has it under the photo, as a workspace. */
export function ExportDialog() {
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
      aria-label="Export"
      isOpen={isOpen}
      width={400}
      onOpenChange={(open) => (open ? null : close())}
    >
      {isOpen && (
        <Layout
          header={
            <DialogHeader
              title="Export"
              onOpenChange={(open) => (open ? null : close())}
            />
          }
          content={
            <LayoutContent>
              <div role="group" aria-label="Export tools">
                <Suspense fallback={<Spinner size="md" shade="subtle" />}>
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
