import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import {
  PageShell,
  StudioFrame,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { useNavigate } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { searchOf } from "../../lib/workspace/workspaces";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";
import { InstalledPlugins } from "./InstalledPlugins";
import { Marketplace } from "./Marketplace";

interface PluginsPageProps {
  show: "installed" | "marketplace";
  /** Where one was in the editor, to lead back there. */
  workspace: string | undefined;
}

/** All that Fade is made of, and what there is to add to it. */
export function PluginsPage({ show, workspace }: PluginsPageProps) {
  const t = useWords();
  const navigate = useNavigate();
  const search = searchOf(workspace);
  return (
    <StudioFrame header={<Navbar search={search} />} tabs={<TabBar />}>
      <PageShell>
        <StudioPageHeader
          title={t("plugins")}
          actions={
            <SegmentedControl
              label={t("plugins.show")}
              value={show}
              onChange={(value) =>
                void navigate({
                  to: "/plugins",
                  search: {
                    workspace,
                    show: value === "marketplace" ? value : undefined,
                  },
                  replace: true,
                })
              }
            >
              <SegmentedControlItem
                label={t("plugins.installed")}
                value="installed"
              />
              <SegmentedControlItem
                label={t("plugins.marketplace")}
                value="marketplace"
              />
            </SegmentedControl>
          }
        />
        <div className="studio-settings">
          {show === "marketplace" ? <Marketplace /> : <InstalledPlugins />}
        </div>
      </PageShell>
    </StudioFrame>
  );
}
