import type { Workspace } from "../../lib/workspace/workspaces";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import {
  PageShell,
  StudioFrame,
  StudioHeader,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useNavigate } from "@tanstack/react-router";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import { useWords } from "../../i18n/messages";
import { AccountMenu } from "../AccountMenu";
import { FadePath } from "../FadePath";
import { InstalledPlugins } from "./InstalledPlugins";
import { Marketplace } from "./Marketplace";

interface PluginsPageProps {
  show: "installed" | "marketplace";
  /** Where one was in the editor, to lead back there. */
  workspace: Workspace | undefined;
}

/** All that Fade is made of, and what there is to add to it. */
export function PluginsPage({ show, workspace }: PluginsPageProps) {
  const t = useWords();
  const links = usePlaceLinks();
  const navigate = useNavigate();
  const search = workspace ? `?workspace=${workspace}` : "";
  return (
    <StudioFrame
      header={
        <StudioHeader
          brand={{ name: "Fade", href: "/projects", active: false }}
          links={links}
          renderLink={(props) => <RouterLink {...props} />}
          settings={`/settings${search}`}
          user={<AccountMenu />}
        />
      }
    >
      <FadePath back={`/${search}`} current={t("plugins")} />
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
