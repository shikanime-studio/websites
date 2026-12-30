import { Button } from "@astryxdesign/core/Button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import {
  PageShell,
  StudioFrame,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { listedPlugins } from "@shikanime-studio/effects/listed";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { searchOf } from "../../lib/workspace/workspaces";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";
import { InstalledPlugins } from "./InstalledPlugins";
import { Marketplace } from "./Marketplace";
import { TryPlugin } from "./TryPlugin";

interface PluginsPageProps {
  show: "installed" | "marketplace";
  /** The id of one in the marketplace, to try it. */
  plugin: string | undefined;
  /** Where one was in the editor, to lead back there. */
  workspace: string | undefined;
}

/** All that Fade is made of, and what there is to add to it. */
export function PluginsPage({ show, plugin, workspace }: PluginsPageProps) {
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
        {show === "installed" ? (
          <div className="studio-settings">
            <InstalledPlugins />
          </div>
        ) : plugin === undefined ? (
          <Marketplace workspace={workspace} />
        ) : (
          <TriedPlugin plugin={plugin} workspace={workspace} />
        )}
      </PageShell>
    </StudioFrame>
  );
}

function TriedPlugin({
  plugin,
  workspace,
}: {
  plugin: string;
  workspace: string | undefined;
}) {
  const t = useWords();
  const navigate = useNavigate();
  const listed = listedPlugins.find(({ id }) => id === plugin);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button
          icon={<ArrowLeft className="h-4 w-4" />}
          label={t("plugins.back")}
          size="sm"
          variant="secondary"
          onClick={() =>
            void navigate({
              to: "/plugins",
              search: { workspace, show: "marketplace" },
            })
          }
        />
      </div>
      {listed ? (
        <TryPlugin key={listed.id} listed={listed} />
      ) : (
        <p role="status">{t("plugins.gone")}</p>
      )}
    </div>
  );
}
