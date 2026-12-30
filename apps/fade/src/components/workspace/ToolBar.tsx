import { StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useModal } from "../../hooks/useModal";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import {
  useSettingsAddress,
  useWorkspace,
} from "../../hooks/workspace/useWorkspace";
import { VersionsSheet } from "../edits/VersionsSheet";
import { AccountMenu } from "../navigation/AccountMenu";
import { NewsMenu } from "../navigation/NewsMenu";
import { ToolBarActions } from "./ToolBarActions";

/** The header that every app shares, with the editor's own keys in it. */
export function ToolBar() {
  const { setModal } = useModal();
  const { place, open } = useWorkspace();
  const links = usePlaceLinks(place);
  const settings = useSettingsAddress();

  return (
    <>
      <StudioHeader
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
        brand={{ name: "Fade", href: "/projects", active: false }}
        links={links}
        news={<NewsMenu />}
        renderLink={(props) => <RouterLink {...props} />}
        settings={settings}
        user={<AccountMenu />}
      />
      <VersionsSheet />
    </>
  );
}
