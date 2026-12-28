import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { addedPluginsAtom } from "../../lib/effects/own-effect-atoms";
import { LayerIcons, toolIcon } from "../../lib/icons";
import { PeoplePluginId } from "../../lib/people/people";
import { ownViewers } from "../../lib/photos/own-viewers";
import { switchOf } from "../../lib/photos/viewer-atoms";
import { plugins } from "../../lib/plugins/plugins";
import { switchPluginAtom } from "../../lib/plugins/switch-atoms";
import { EditGroups, modulesOf } from "../../lib/workspace/workspaces";

/**
 * Every plugin that can be switched on or off: the rendering modules, by where
 * their settings are, and what shows the files that are not photos.
 */
export function PluginSettings() {
  const t = useWords();
  const words = useModuleWords();
  const all = [...plugins, ...useAtomValue(addedPluginsAtom)];
  return (
    <div className="flex flex-col gap-5">
      <p className="text-secondary text-xs opacity-80">{t("plugins.why")}</p>
      {EditGroups.map((group) => (
        <PluginGroup key={group} title={t(`workspace.${group}`)}>
          {modulesOf(group, all).map((plugin) => (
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

interface PluginSwitchProps {
  /** What the settings call it. */
  id: string;
  label: string;
  icon: LucideIcon;
  description?: string;
}

function PluginSwitch({ id, icon, ...words }: PluginSwitchProps) {
  const [off, switchPlugin] = useAtom(switchPluginAtom);
  return (
    <Switch
      {...words}
      labelIcon={icon}
      labelPosition="start"
      labelSpacing="spread"
      value={!off.includes(id)}
      onChange={(isOn) => switchPlugin({ id, isOn })}
    />
  );
}
