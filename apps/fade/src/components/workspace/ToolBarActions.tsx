import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { History, Search } from "lucide-react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useIsPhone, useIsWide } from "../../hooks/useIsPhone";
import { usePanels } from "../../hooks/workspace/usePanels";
import {
  useSettingsAddress,
  useWorkspace,
} from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { activeEditsAtom } from "../../lib/edits/edits-atoms";
import { WorkspaceIcons } from "../../lib/icons";
import { isSearchingAtom } from "../../lib/workspace/sought-atoms";
import { AssistantButton } from "../assistant/AssistantButton";
import { LayoutsMenu } from "./LayoutsMenu";

/** The keys of the editor, as far as the window has room for them. */
export function ToolBarActions({
  onExportClick,
  onVersionsClick,
}: {
  onExportClick: () => void;
  onVersionsClick: () => void;
}) {
  const t = useWords();
  const settings = useSettingsAddress();
  const hasEdits = useAtomValue(activeEditsAtom) !== null;
  const isPhone = useIsPhone();
  const { place } = useWorkspace();
  const { selectedFile } = useGallery();
  const isWide = useIsWide();
  const { panels, isShown } = usePanels();
  const hasVersions = panels.some(
    (panel) => panel.id === "versions" && isShown(panel),
  );
  const openSearch = useAtomSet(isSearchingAtom);

  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {!isPhone && (
        <IconButton
          icon={<Search className="h-4.5 w-4.5" />}
          label={t("fade.search")}
          tooltip={t("fade.searchKeys")}
          onClick={() => openSearch(true)}
          size="sm"
          variant="ghost"
        />
      )}
      {!isPhone && <LayoutsMenu />}
      <AssistantButton href={settings} />
      {(isPhone || place === "library" || !hasVersions) && (
        <IconButton
          icon={<History className="h-4.5 w-4.5" />}
          label={t("panel.versions")}
          isDisabled={!hasEdits}
          onClick={onVersionsClick}
          size="sm"
          variant="ghost"
        />
      )}
      {!isPhone && (
        <Button
          icon={<WorkspaceIcons.export aria-hidden className="h-4 w-4" />}
          isDisabled={!selectedFile}
          isIconOnly={!isWide}
          label={t("export")}
          onClick={onExportClick}
          size="sm"
          variant="secondary"
        />
      )}
    </div>
  );
}
