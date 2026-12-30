import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useAppHotkeys, useFormatForDisplay } from "@tanstack/react-hotkeys";
import { History, Search } from "lucide-react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useIsPhone, useIsWide } from "../../hooks/useIsPhone";
import { usePanels } from "../../hooks/workspace/usePanels";
import {
  useWorkspace,
  useWorkspaceSearch,
} from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { WorkspaceIcons } from "../../lib/icons";
import { isSearchingAtom } from "../../lib/workspace/sought-atoms";
import { AskButton } from "../ask/AskButton";
import { AssistantButton } from "../assistant/AssistantButton";
import { LayoutsButton } from "../layouts/LayoutsButton";

/** The keys of the editor, as far as the window has room for them. */
export function ToolBarActions({
  onExportClick,
  onVersionsClick,
}: {
  onExportClick: () => void;
  onVersionsClick: () => void;
}) {
  const t = useWords();
  const search = useWorkspaceSearch();
  const hasEdits = !useAtomValue(isLoadingEditsAtom);
  const isPhone = useIsPhone();
  const { place } = useWorkspace();
  const { selectedFile } = useGallery();
  const isWide = useIsWide();
  const { panels, isShown } = usePanels();
  const hasVersions = panels.some(
    (panel) => panel.id === "versions" && isShown(panel),
  );
  const openSearch = useAtomSet(isSearchingAtom);
  const { hotkey } = useAppHotkeys().search;
  const format = useFormatForDisplay();

  return (
    <div className="flex items-center sm:gap-2">
      {!isPhone && (
        <StudioIconButton
          icon={<Search className="h-4.5 w-4.5" />}
          label={t("fade.search")}
          tooltip={
            hotkey
              ? t("fade.searchKeys", { keys: format(hotkey) })
              : t("fade.search")
          }
          onClick={() => openSearch(true)}
          size="sm"
          variant="ghost"
        />
      )}
      {!isPhone && <LayoutsButton />}
      <AskButton />
      <AssistantButton href={`/settings${search}`} />
      {(isPhone || place === "library" || !hasVersions) && (
        <StudioIconButton
          icon={<History className="h-4.5 w-4.5" />}
          label={t("panel.versions")}
          isDisabled={!hasEdits}
          onClick={onVersionsClick}
          size="sm"
          variant="ghost"
        />
      )}
      {!isPhone && (
        <StudioIconButton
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
