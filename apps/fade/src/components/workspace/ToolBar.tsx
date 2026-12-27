import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioHeader } from "@shikanime-studio/design";
import { StudioLanguagePicker } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { History, Search, Settings } from "lucide-react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useIsPhone, useIsWide } from "../../hooks/useIsPhone";
import { useModal } from "../../hooks/useModal";
import { usePanels } from "../../hooks/workspace/usePanels";
import {
  useSettingsAddress,
  useWorkspace,
} from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { activeEditsAtom } from "../../lib/edits/edits-atoms";
import { isSearchingAtom } from "../../lib/workspace/sought-atoms";
import { AccountMenu } from "../AccountMenu";
import { AssistantButton } from "../assistant/AssistantButton";
import { VersionsSheet } from "../edits/VersionsSheet";
import { WorkspaceIcons } from "../icons";
import { OpenProject } from "../projects/OpenProject";
import { usePlaceLinks } from "./place-links";

/** The header that every app shares, with the editor's own keys in it. */
export function ToolBar() {
  const { setModal } = useModal();
  const { place } = useWorkspace();
  const links = usePlaceLinks(place);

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
        center={<OpenProject />}
        brand={{
          name: "Fade",
          href: "/",
        }}
        language={<StudioLanguagePicker />}
        links={links}
        renderLink={(props) => <RouterLink {...props} />}
        user={<AccountMenu />}
      />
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
      {!isWide && <OpenProject isIconOnly />}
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
      <IconButton
        icon={<Settings className="h-4.5 w-4.5" />}
        label={t("fade.settings")}
        href={settings}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
