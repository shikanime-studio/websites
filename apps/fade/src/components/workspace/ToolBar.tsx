import { useModal } from "../../hooks/useModal";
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
  const { place, open } = useWorkspace();
  const search = useWorkspaceSearch();

  return (
    <>
      <Navbar
        actions={
          <ToolBarActions
            onExportClick={() => {
              open("export");
            }}
            onVersionsClick={() => {
              setModal("versions");
            }}
          />
        }
        place={place}
        search={search}
      />
      <VersionsSheet />
    </>
  );
}
