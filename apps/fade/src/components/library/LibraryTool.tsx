import type { PanelProps } from "../../lib/workspace/panel-atoms";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense, useRef } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useSought } from "../../hooks/workspace/useSought";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { AloneContext } from "../../lib/alone-context";

/** One tool of the Library, in a panel that has its name. */
export function LibraryTool({ id }: PanelProps) {
  const t = useWords();
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, id);
  const { selectedFile } = useGallery();
  const tool = useTools().find((one) => one.id === id);
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;
  return (
    <div ref={ref} className="p-3">
      <Suspense fallback={<StudioLoading />}>
        <AloneContext value>{tool?.render(selectedFile)}</AloneContext>
      </Suspense>
    </div>
  );
}
