import type { PanelProps } from "../../lib/workspace/panel-atoms";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Suspense, useRef } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useSought } from "../../hooks/workspace/useSought";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { AloneContext } from "../../lib/alone-context";
import { releasesAtom } from "../../lib/releases/release-atoms";
import { ReleasesSection } from "../releases/ReleasesSection";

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
        {id === "project" && <OldReleases />}
      </Suspense>
    </div>
  );
}

/** Who has releases still finds them, and nobody else hears of them. */
function OldReleases() {
  const releases = AsyncResult.getOrElse(
    useAtomValue(releasesAtom),
    () => null,
  );
  return releases?.length ? <ReleasesSection /> : null;
}
