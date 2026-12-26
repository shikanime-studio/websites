import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useAtomValue } from "@effect/atom-react";
import { StudioHeader, StudioUserMenu } from "@shikanime-studio/design";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { AlertTriangle, Download, FolderOpen, Settings } from "lucide-react";
import { useDirectory } from "../hooks/useDirectory";
import { useGallery } from "../hooks/useGallery";
import { useIsSmall } from "../hooks/useIsPhone";
import { useModal } from "../hooks/useModal";
import { selectedDrawingAtom } from "../lib/gallery-atoms";
import {
  signInPage,
  signOutOfStudio,
  studioSessionAtom,
} from "../lib/studio";
import { AssistantButton } from "./AssistantButton";
import { ExportModal } from "./ExportModal";
import { SettingsModal } from "./SettingsModal";

/** The header that every app shares, with the editor's own keys in it. */
export function ToolBar() {
  const { modal, setModal } = useModal();
  const session = useAtomValue(studioSessionAtom);

  return (
    <>
      <StudioHeader
        actions={
          <ToolBarActions
            onExportClick={() => {
              setModal("export");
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
        user={
          <StudioUserMenu
            onSignOut={signOutOfStudio}
            signIn={signInPage}
            user={
              isInitial(session) ? undefined : getOrElse(session, () => null)
            }
          />
        }
      />

      <ExportModal
        open={modal === "export"}
        onClose={() => {
          setModal(undefined);
        }}
      />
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
  onExportClick: () => void;
  onSettingsClick: () => void;
}

function ToolBarActions({
  onExportClick,
  onSettingsClick,
}: ToolBarActionsProps) {
  const hasPhoto = useAtomValue(selectedDrawingAtom) !== null;
  const { select, isSupported } = useDirectory();
  const isSmall = useIsSmall();

  return (
    <div className="flex items-center gap-1 sm:gap-2">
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
      <Button
        icon={<Download className="h-4 w-4" />}
        isIconOnly={isSmall}
        label="Export"
        isDisabled={!hasPhoto}
        onClick={onExportClick}
        size="sm"
        variant="secondary"
      />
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
