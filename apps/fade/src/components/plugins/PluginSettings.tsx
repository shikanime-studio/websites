import { Switch } from "@astryxdesign/core/Switch";
import { useAtom } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { LayerIcons, toolIcon } from "../../lib/icons";
import { PeoplePluginId } from "../../lib/people/people";
import { switchPluginAtom } from "../../lib/plugins/plugin-atoms";
import { plugins } from "../../lib/plugins/plugins";
import { EditGroups, modulesOf } from "../../lib/workspace/workspaces";

/** Every rendering module, by where its settings are, to switch on or off. */
export function PluginSettings() {
  const t = useWords();
  const words = useModuleWords();
  const [off, switchPlugin] = useAtom(switchPluginAtom);
  return (
    <div className="flex flex-col gap-5">
      <p className="text-secondary text-xs opacity-80">{t("plugins.why")}</p>
      {EditGroups.map((group) => (
        <div
          key={group}
          role="group"
          aria-label={t("plugins.of", { group: t(`workspace.${group}`) })}
        >
          <h3 className="mb-2 font-medium">{t(`workspace.${group}`)}</h3>
          <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {modulesOf(group, plugins).map((plugin) => (
              <Switch
                key={plugin.id}
                label={words.label(plugin)}
                labelIcon={toolIcon(plugin.id)}
                labelPosition="start"
                labelSpacing="spread"
                value={!off.includes(plugin.id)}
                onChange={(isOn) => switchPlugin({ id: plugin.id, isOn })}
              />
            ))}
          </div>
        </div>
      ))}
      <div
        role="group"
        aria-label={t("plugins.of", { group: t("plugins.masks") })}
      >
        <h3 className="mb-2 font-medium">{t("plugins.masks")}</h3>
        <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          <Switch
            label={t("module.people")}
            labelIcon={LayerIcons.people}
            labelPosition="start"
            labelSpacing="spread"
            description={t("hint.people")}
            value={!off.includes(PeoplePluginId)}
            onChange={(isOn) => switchPlugin({ id: PeoplePluginId, isOn })}
          />
        </div>
      </div>
    </div>
  );
}
