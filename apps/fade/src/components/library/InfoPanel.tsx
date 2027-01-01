import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { useGallery } from "../../hooks/photos/useGallery";
import { useAtHand } from "../../hooks/workspace/useAtHand";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { InfoTools } from "../../lib/workspace/info-tools";
import { toolsInGroup } from "../../lib/workspace/tools";
import { ToolList } from "../workspace/ToolList";

/** What is known of the photo, and where it comes from. */
export function InfoPanel() {
  const t = useWords();
  const { selectedFile } = useGallery();
  const all = useTools();
  const atHand = useAtHand();
  if (!selectedFile)
    return <EmptyState title={t("photos.noneSelected")} isCompact />;
  const tools = toolsInGroup({ tools: InfoTools }, all, selectedFile, atHand);
  return (
    <div className="px-3">
      <Part>
        <ToolList fileItem={selectedFile} tools={tools} />
      </Part>
    </div>
  );
}
