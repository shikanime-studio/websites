import { useIsPhone } from "../../hooks/useIsPhone";
import {
  useWorkspace,
  useWorkspaceSearch,
} from "../../hooks/workspace/useWorkspace";
import { VersionsSheet } from "../edits/VersionsSheet";
import { Navbar } from "../navigation/Navbar";
import { SearchedEditor } from "./SearchedEditor";
import { ToolBarActions } from "./ToolBarActions";

/** The header that every app shares, with the editor's own keys in it. */
export function ToolBar() {
  const { place } = useWorkspace();
  const search = useWorkspaceSearch();
  const isPhone = useIsPhone();

  return (
    <>
      <Navbar
        actions={<ToolBarActions />}
        place={place}
        search={search}
        searched={SearchedEditor}
      />
      {isPhone && <VersionsSheet />}
    </>
  );
}
