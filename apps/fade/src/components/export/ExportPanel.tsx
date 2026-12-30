import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { ExportSection } from "./ExportSection";

/** The export beside the photo. A phone has it under the photo. */
export function ExportPanel() {
  const t = useWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;
  return (
    <div
      role="group"
      aria-label={t("workspace.tools", { workspace: t("workspace.export") })}
      aria-busy={isLoading}
      className="max-w-md p-3"
    >
      <Suspense fallback={<StudioLoading />}>
        <ExportSection />
      </Suspense>
    </div>
  );
}
