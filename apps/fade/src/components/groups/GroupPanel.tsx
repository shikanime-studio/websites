import type { PanelProps } from "../../lib/workspace/panel-atoms";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useToolGroups } from "../../hooks/workspace/useToolGroups";
import { useWords } from "../../i18n/messages";
import { AloneContext } from "../../lib/alone-context";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { onlyToolIn } from "../../lib/workspace/group-titles";
import { GroupTools } from "./GroupTools";

/** One group of tools, in a panel of its own. */
export function GroupPanel({ id }: PanelProps) {
  return (
    <Suspense fallback={<StudioLoading />}>
      <Group id={id} />
    </Suspense>
  );
}

function Group({ id }: { id: string }) {
  const t = useWords();
  const { selectedFile } = useGallery();
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const group = useToolGroups().groups.find((one) => one.id === id);
  if (!group) return null;
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;
  const isAlone = onlyToolIn(group) !== undefined;
  return (
    <div aria-busy={isLoading} className={isAlone ? "h-full pt-2" : "h-full"}>
      <AloneContext value={isAlone}>
        <GroupTools group={group} fileItem={selectedFile} />
      </AloneContext>
    </div>
  );
}
