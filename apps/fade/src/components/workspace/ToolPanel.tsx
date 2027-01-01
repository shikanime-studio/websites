import type { FileItem } from "../../lib/photos/fs";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { useGallery } from "../../hooks/photos/useGallery";
import { useToolGroups } from "../../hooks/workspace/useToolGroups";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { StepToolId } from "../../lib/workspace/tools";
import { isForPhoto } from "../../lib/workspace/workspaces";
import { Needing } from "../attention/Needing";
import { GroupTools } from "../groups/GroupTools";
import { ToolList } from "./ToolList";

/** Every tool of Edit, without the groups that were pulled out. */
export function ToolPanel() {
  return (
    <Part>
      <PlaceTools />
    </Part>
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

/** The step, and under it the tools of the group that is open. */
function EditTools({ fileItem }: { fileItem: FileItem }) {
  const all = useTools();
  const { shown } = useToolGroups();
  const steps = all.filter(({ id }) => id === StepToolId);
  return (
    <>
      {(!shown || !isForPhoto(shown.id)) && (
        <div className="px-3">
          <Needing of="edits">
            <ToolList fileItem={fileItem} tools={steps} />
          </Needing>
        </div>
      )}
      {shown && <GroupTools group={shown} fileItem={fileItem} />}
    </>
  );
}
