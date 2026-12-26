import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { FolderOpen, History, ImagePlus, Search, Settings } from "lucide-react";
import { useDirectory } from "../hooks/useDirectory";
import { useGallery } from "../hooks/useGallery";
import { useIsPhone, useIsWide } from "../hooks/useIsPhone";
import { useModal } from "../hooks/useModal";
import { usePanels } from "../hooks/usePanels";
import { useSettingsAddress, useWorkspace } from "../hooks/useWorkspace";
import { activeEditsAtom } from "../lib/edits-atoms";
import { isSearchingAtom } from "../lib/sought-atoms";
import { WorkspaceLabels, Workspaces } from "../lib/workspaces";
import { AccountMenu } from "./AccountMenu";
import { AssistantButton } from "./AssistantButton";
import { VersionsSheet } from "./VersionsSheet";

/** The header that every app shares, with the editor's own keys in it. */
export function ToolBar() {
  const { setModal } = useModal();
  const { workspace } = useWorkspace();

  return (
    <>
      <StudioHeader
        actions={
          <ToolBarActions
            onVersionsClick={() => {
              setModal("versions");
            }}
          />
        }
        brand={{
          name: "Fade",
          href: "/",
        }}
        center={<ToolBarStatus />}
        links={Workspaces.map((id) => ({
          href: `/?workspace=${id}`,
          label: WorkspaceLabels[id],
          active: id === workspace,
        }))}
        renderLink={(props) => <RouterLink {...props} />}
        user={<AccountMenu />}
      />
      <VersionsSheet />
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
}

function ToolBarActions({ onVersionsClick }: ToolBarActionsProps) {
  const settings = useSettingsAddress();
  const hasEdits = useAtomValue(activeEditsAtom) !== null;
  const isPhone = useIsPhone();
  const { shown } = usePanels();
  const { select, canOpenFolders } = useDirectory();
  const isWide = useIsWide();
  const openSearch = useAtomSet(isSearchingAtom);

  return (
    <div className="flex items-center gap-1 sm:gap-2">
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
      <AssistantButton href={settings} />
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
      <IconButton
        icon={<Settings className="h-4.5 w-4.5" />}
        label="Settings"
        href={settings}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
