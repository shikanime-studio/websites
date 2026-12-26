import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useAtomValue } from "@effect/atom-react";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { AlertTriangle, FolderOpen, History, Settings } from "lucide-react";
import { siGithub } from "simple-icons";
import { useDirectory } from "../hooks/useDirectory";
import { useGallery } from "../hooks/useGallery";
import { useIsPhone, useIsSmall } from "../hooks/useIsPhone";
import { useModal } from "../hooks/useModal";
import { usePanels } from "../hooks/usePanels";
import { useWorkspace } from "../hooks/useWorkspace";
import { activeEditsAtom } from "../lib/edits-atoms";
import { WorkspaceLabels, Workspaces } from "../lib/workspaces";
import { AssistantButton } from "./AssistantButton";
import { SettingsModal } from "./SettingsModal";
import { VersionsSheet } from "./VersionsPanel";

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
  const { select, isSupported } = useDirectory();
  const isSmall = useIsSmall();

  return (
    <div className="flex items-center gap-2">
      {!isSupported && (
        <Tooltip content="Browser support is limited" placement="below">
          <IconButton
            icon={<AlertTriangle className="text-warning h-5 w-5" />}
            label="Warning"
            size="sm"
            variant="ghost"
          />
        </Tooltip>
      )}
      <AssistantButton onClick={onSettingsClick} />
      <Button
        icon={<FolderOpen className="h-4 w-4" />}
        isIconOnly={isSmall}
        label="Open Folder"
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
        className="hidden sm:block"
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
