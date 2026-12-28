import type { EditGroup } from "../../lib/workspace/workspaces";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense, useRef } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useAtHand } from "../../hooks/workspace/useAtHand";
import { useSought } from "../../hooks/workspace/useSought";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { soughtGroup } from "../../lib/workspace/sought-atoms";
import { toolsInGroup } from "../../lib/workspace/tools";
import { ToolList } from "./ToolList";

/** One group of tools, in a panel of its own. */
export function GroupPanel({ group }: { group: EditGroup }) {
  return (
    <Suspense fallback={<StudioLoading />}>
      <GroupTools group={group} />
    </Suspense>
  );
}

function GroupTools({ group }: { group: EditGroup }) {
  const t = useWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const atHand = useAtHand();
  const all = useTools();
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, soughtGroup(group));
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;

  const tools = toolsInGroup(group, all, selectedFile, atHand);
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t(`workspace.${group}`)}
      aria-busy={isLoading}
      className="px-3"
    >
      {tools.length === 0 ? (
        <EmptyState title={t("panel.nothing")} isCompact />
      ) : (
        <ToolList fileItem={selectedFile} tools={tools} />
      )}
    </div>
  );
}
