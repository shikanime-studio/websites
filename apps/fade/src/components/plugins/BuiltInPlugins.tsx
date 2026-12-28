import type { ReactNode } from "react";
import { Bot, FileDown } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { ownAssistantTools } from "../../lib/assistant/assistant";
import { assistantSwitch } from "../../lib/assistant/assistant-tools";
import { exporterSwitch, ownExporters } from "../../lib/export/exporters";
import { LayerIcons, toolIcon } from "../../lib/icons";
import { PeoplePluginId } from "../../lib/people/people";
import { ownViewers } from "../../lib/photos/own-viewers";
import { switchOf } from "../../lib/photos/viewer-atoms";
import { plugins } from "../../lib/plugins/plugins";
import { EditGroups, modulesOf } from "../../lib/workspace/workspaces";
import { PluginSwitch } from "./PluginSwitch";

/**
 * What Fade comes with and can go without: the rendering modules, by where
 * their settings are, what shows the files that are not photos, what photos
 * are exported as, and what an assistant can ask for.
 */
export function BuiltInPlugins() {
  const t = useWords();
  const words = useModuleWords();
  return (
    <div className="flex flex-col gap-5">
      <p className="text-secondary text-xs opacity-80">{t("plugins.why")}</p>
      {EditGroups.map((group) => (
        <PluginGroup key={group} title={t(`workspace.${group}`)}>
          {modulesOf(group, plugins).map((plugin) => (
            <PluginSwitch
              key={plugin.id}
              id={plugin.id}
              label={words.label(plugin)}
              icon={toolIcon(plugin.id)}
            />
          ))}
        </PluginGroup>
      ))}
      <PluginGroup title={t("plugins.masks")}>
        <PluginSwitch
          id={PeoplePluginId}
          label={t("module.people")}
          icon={LayerIcons.people}
          description={t("hint.people")}
        />
      </PluginGroup>
      <PluginGroup title={t("viewers")}>
        {ownViewers
          .filter(({ isAlwaysOn }) => !isAlwaysOn)
          .map((viewer) => (
            <PluginSwitch
              key={viewer.id}
              id={switchOf(viewer)}
              label={t(viewer.title)}
              icon={viewer.icon}
            />
          ))}
      </PluginGroup>
      <PluginGroup title={t("plugins.exports")}>
        {ownExporters
          .filter(({ isAlwaysOn }) => !isAlwaysOn)
          .map((exporter) => (
            <PluginSwitch
              key={exporter.id}
              id={exporterSwitch(exporter)}
              label={exporter.name}
              icon={FileDown}
            />
          ))}
      </PluginGroup>
      <PluginGroup title={t("assistant")}>
        {ownAssistantTools
          .filter(({ isAlwaysOn }) => !isAlwaysOn)
          .map((tool) => (
            <PluginSwitch
              key={tool.id}
              id={assistantSwitch(tool)}
              label={t(tool.label)}
              icon={Bot}
            />
          ))}
      </PluginGroup>
    </div>
  );
}

interface PluginGroupProps {
  title: string;
  children: ReactNode;
}

function PluginGroup({ title, children }: PluginGroupProps) {
  const t = useWords();
  return (
    <div role="group" aria-label={t("plugins.of", { group: title })}>
      <h3 className="mb-2 font-medium">{title}</h3>
      <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}
