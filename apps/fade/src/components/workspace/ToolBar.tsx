import { useIsPhone } from "../../hooks/useIsPhone";
import { useModal } from "../../hooks/useModal";
import { focusTab } from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import {
  useWorkspace,
  useWorkspaceSearch,
} from "../../hooks/workspace/useWorkspace";
import { VersionsSheet } from "../edits/VersionsSheet";
import { Navbar } from "../navigation/Navbar";
import { ToolBarActions } from "./ToolBarActions";

/** The header that every app shares, with the editor's own keys in it. */
export function ToolBar() {
  const { setModal } = useModal();
  const { place } = useWorkspace();
  const { panel, change } = usePanels();
  const isPhone = useIsPhone();
  /** In its own panel where there is one, and else over the photo. */
  const showVersions = () => {
    if (isPhone || !panel("versions")) {
      setModal("versions");
      return;
    }
    change({ _tag: "reveal", place, id: "versions" });
    focusTab("versions");
  };
  const search = useWorkspaceSearch();

  return (
    <>
      <Navbar
        actions={<ToolBarActions onVersionsClick={showVersions} />}
        place={place}
        search={search}
      />
      <VersionsSheet />
    </>
  );
}
