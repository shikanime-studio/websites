import type { FileItem } from "../../lib/photos/fs";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useToolGroups } from "../../hooks/workspace/useToolGroups";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { StepToolId } from "../../lib/workspace/tools";
import { Needing } from "../attention/Needing";
import { GroupTabs } from "../groups/GroupTabs";
import { GroupTools } from "../groups/GroupTools";
import { ToolList } from "./ToolList";

/** Every tool of Edit, without the groups that were pulled out. */
export function ToolPanel() {
  return (
    <Suspense fallback={<StudioLoading />}>
      <PlaceTools />
    </Suspense>
  );
}

function PlaceTools() {
  const t = useWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;

  return (
    <div
      role="group"
      aria-label={t("workspace.tools", { workspace: t("place.edit") })}
      aria-busy={isLoading}
      className="h-full"
    >
      <EditTools fileItem={selectedFile} />
    </div>
  );
}

/** The groups, and under them the step and the tools of the one that is open. */
function EditTools({ fileItem }: { fileItem: FileItem }) {
  const all = useTools();
  const { shown } = useToolGroups();
  return (
    <div className="flex h-full flex-col">
      <GroupTabs />
      <div className="scrollbar-thin min-h-24 flex-1 overflow-y-auto">
        <div className="px-3">
          <Needing of="edits">
            <ToolList
              fileItem={fileItem}
              tools={all.filter(({ id }) => id === StepToolId)}
            />
          </Needing>
        </div>
        {shown && <GroupTools group={shown} fileItem={fileItem} />}
      </div>
    </div>
  );
}
