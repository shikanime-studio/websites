import type { ReactNode } from "react";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";

/** A part of the export beside the photo. A phone has all under the photo. */
export function ExportPanel({ children }: { children: ReactNode }) {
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
      className="flex max-w-md flex-col gap-4 p-3"
    >
      <Suspense fallback={<StudioLoading />}>{children}</Suspense>
    </div>
  );
}
