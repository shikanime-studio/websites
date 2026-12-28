import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { History, Search } from "lucide-react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useIsPhone, useIsWide } from "../../hooks/useIsPhone";
import { useModal } from "../../hooks/useModal";
import { usePanels } from "../../hooks/workspace/usePanels";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import {
  useSettingsAddress,
  useWorkspace,
} from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { activeEditsAtom } from "../../lib/edits/edits-atoms";
import { WorkspaceIcons } from "../../lib/icons";
import { isSearchingAtom } from "../../lib/workspace/sought-atoms";
import { AccountMenu } from "../AccountMenu";
import { AssistantButton } from "../assistant/AssistantButton";
import { VersionsSheet } from "../edits/VersionsSheet";
import { FadePath } from "../FadePath";
import { NewsMenu } from "../NewsMenu";
import { LayoutsMenu } from "./LayoutsMenu";

/** The header that every app shares, with the editor's own keys in it. */
export function ToolBar() {
  const { setModal } = useModal();
  const { place } = useWorkspace();
  const links = usePlaceLinks(place);
  const settings = useSettingsAddress();

  return (
    <>
      <StudioHeader
        actions={
          <ToolBarActions
            onExportClick={() => {
              setModal("export");
            }}
            onVersionsClick={() => {
              setModal("versions");
            }}
          />
        }
        brand={{ name: "Fade", href: "/projects", active: false }}
        links={links}
        news={<NewsMenu />}
        renderLink={(props) => <RouterLink {...props} />}
        settings={settings}
        user={<AccountMenu />}
      />
      <FadePath />
      <VersionsSheet />
    </>
  );
}

interface ToolBarActionsProps {
  onExportClick: () => void;
  onVersionsClick: () => void;
}

function ToolBarActions({
  onExportClick,
  onVersionsClick,
}: ToolBarActionsProps) {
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
