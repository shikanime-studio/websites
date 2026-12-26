import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { FolderOpen, History, ImagePlus, Search, Settings } from "lucide-react";
import { siGithub } from "simple-icons";
import { useDirectory } from "../hooks/useDirectory";
import { useGallery } from "../hooks/useGallery";
import { useIsPhone, useIsWide } from "../hooks/useIsPhone";
import { useModal } from "../hooks/useModal";
import { usePanels } from "../hooks/usePanels";
import { useWorkspace } from "../hooks/useWorkspace";
import { activeEditsAtom } from "../lib/edits-atoms";
import { isSearchingAtom } from "../lib/sought-atoms";
import { WorkspaceLabels, Workspaces } from "../lib/workspaces";
import { AssistantButton } from "./AssistantButton";
import { SettingsModal } from "./SettingsModal";
import { VersionsSheet } from "./VersionsSheet";

/** Fade runs the shared band in its compact density: an editor cannot spend
 *  64px on chrome, but the structure is the same as every other app. */
export function ToolBar() {
  const { modal, setModal } = useModal();
  const { workspace } = useWorkspace();

  return (
    <>
      <StudioHeader
        actions={
          <ToolBarActions
            onVersionsClick={() => {
              setModal("versions");
            }}
            onSettingsClick={() => {
              setModal("settings");
            }}
          />
        }
        brand={{
          name: "Fade",
          href: "/",
        }}
        center={<ToolBarStatus />}
        density="compact"
        links={Workspaces.map((id) => ({
          href: `/?workspace=${id}`,
          label: WorkspaceLabels[id],
          active: id === workspace,
        }))}
        renderLink={(props) => <RouterLink {...props} />}
      />
      <VersionsSheet />

      <SettingsModal
        open={modal === "settings"}
        onClose={() => {
          setModal(undefined);
        }}
      />
    </>
  );
}

function ToolBarStatus() {
  const { files, selectedIndex } = useGallery();

  return (
    <span className="text-secondary font-mono text-xs tabular-nums">
      {files.length > 0 ? `${selectedIndex + 1} / ${files.length}` : ""}
    </span>
  );
}

interface ToolBarActionsProps {
  onVersionsClick: () => void;
  onSettingsClick: () => void;
}

function ToolBarActions({
  onVersionsClick,
  onSettingsClick,
}: ToolBarActionsProps) {
  const hasEdits = useAtomValue(activeEditsAtom) !== null;
  const isPhone = useIsPhone();
  const { shown } = usePanels();
  const { select, canOpenFolders } = useDirectory();
  const isWide = useIsWide();
  const openSearch = useAtomSet(isSearchingAtom);

  return (
    <div className="flex items-center gap-2">
      {!isPhone && (
        <IconButton
          icon={<Search className="h-4.5 w-4.5" />}
          label="Search"
          tooltip="Search (Ctrl K or ⌘ K)"
          onClick={() => openSearch(true)}
          size="sm"
          variant="ghost"
        />
      )}
      <AssistantButton onClick={onSettingsClick} />
      <Button
        icon={
          canOpenFolders ? (
            <FolderOpen className="h-4 w-4" />
          ) : (
            <ImagePlus className="h-4 w-4" />
          )
        }
        isIconOnly={!isWide}
        label={canOpenFolders ? "Open Folder" : "Add photos"}
        onClick={() => {
          void select();
        }}
        size="sm"
        variant="secondary"
      />
      {(isPhone || !shown.versions) && (
        <IconButton
          icon={<History className="h-4.5 w-4.5" />}
          label="Versions"
          isDisabled={!hasEdits}
          onClick={onVersionsClick}
          size="sm"
          variant="ghost"
        />
      )}
      <a
        aria-label="GitHub Repository"
        className="hidden lg:block"
        href="https://github.com/shikanime-studio/websites/tree/main/apps/fade"
        rel="noopener noreferrer"
        target="_blank"
      >
        <IconButton
          icon={
            <svg className="h-4.5 w-4.5 fill-current" viewBox="0 0 24 24">
              <path d={siGithub.path} />
            </svg>
          }
          label="GitHub Repository"
          size="sm"
          variant="ghost"
        />
      </a>
      <IconButton
        icon={<Settings className="h-4.5 w-4.5" />}
        label="Settings"
        onClick={onSettingsClick}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
