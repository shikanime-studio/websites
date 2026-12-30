import type { FileItem } from "../../lib/photos/fs";
import type { AtHand } from "../../lib/workspace/tools";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useAtHand } from "../../hooks/workspace/useAtHand";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { spaceOf } from "../../lib/workspace/grid";
import { StepToolId, toolsOf } from "../../lib/workspace/tools";
import { EditGroups } from "../../lib/workspace/workspaces";
import { Needing } from "../attention/Needing";
import { ToolGroup } from "./ToolGroup";
import { ToolList } from "./ToolList";

/** Every tool of the place, without the groups that were pulled out. */
export function ToolPanel({ place }: { place: string }) {
  return (
    <Suspense fallback={<StudioLoading />}>
      <PlaceTools place={place} />
    </Suspense>
  );
}

function PlaceTools({ place }: { place: string }) {
  const t = useWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const atHand = useAtHand();
  const all = useTools();
  const title =
    useAtomValue(placesAtom).find(({ id }) => id === place)?.title ??
    "panel.tools";
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;

  return (
    <div
      role="group"
      aria-label={t("workspace.tools", { workspace: t(title) })}
      aria-busy={isLoading}
    >
      {place === "library" ? (
        <div className="px-3">
          <ToolList
            fileItem={selectedFile}
            tools={toolsOf(place, all, selectedFile, atHand)}
          />
        </div>
      ) : (
        <EditTools fileItem={selectedFile} atHand={atHand} />
      )}
    </div>
  );
}

/** The step, and under it the groups that have no panel of their own. */
function EditTools({
  fileItem,
  atHand,
}: {
  fileItem: FileItem;
  atHand: AtHand;
}) {
  const all = useTools();
  const { grid } = usePanels();
  return (
    <>
      <div className="px-3">
        <Needing of="edits">
          <ToolList
            fileItem={fileItem}
            tools={all.filter(({ id }) => id === StepToolId)}
          />
        </Needing>
      </div>
      {EditGroups.filter((group) => !spaceOf(grid, group)).map((group) => (
        <ToolGroup
          key={group}
          atHand={atHand}
          fileItem={fileItem}
          group={group}
        />
      ))}
    </>
  );
}
