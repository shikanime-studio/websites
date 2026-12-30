import type { RenderPlugin } from "@shikanime-studio/images";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { use } from "react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { AloneContext } from "../../lib/alone-context";
import { moduleLayerAtom } from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { plugins } from "../../lib/plugins/plugins";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { workspaceOf } from "../../lib/workspace/workspaces";
import { Section } from "../controls/CollapsibleSection";
import { ModuleControls } from "./ModuleControls";

/**
 * There are many effects, so they start as a list of names. One that someone
 * added is what they came for.
 */
const startsFolded = (plugin: RenderPlugin): boolean =>
  workspaceOf(plugin) === "effects" && plugins.includes(plugin);

/** The settings of one plugin, on the chosen overlay if it can have them. */
export function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
  const t = useWords();
  const modules = useModuleWords();
  const { step } = useEditWords();
  const layer = useAtomValue(moduleLayerAtom(plugin.id));
  const { openModules } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const isAlone = use(AloneContext);
  if (!layer) return null;
  const { maskedName, ...edited } = layer;

  if (isAlone) {
    return (
      <>
        {maskedName !== null && (
          <Text type="supporting">
            {t("step.onlyOn", { name: step(maskedName) })}
          </Text>
        )}
        <ModuleControls plugin={plugin} {...edited} />
      </>
    );
  }
  return (
    <Section
      title={
        maskedName === null
          ? modules.label(plugin)
          : t("step.module", {
              module: modules.label(plugin),
              name: step(maskedName),
            })
      }
      icon={toolIcon(plugin.id)}
      isOpen={openModules?.[plugin.id] ?? !startsFolded(plugin)}
      onOpenChange={(isOpen) =>
        setSetting({
          _tag: "set",
          id: "openModules",
          value: { ...openModules, [plugin.id]: isOpen },
        })
      }
    >
      <ModuleControls plugin={plugin} {...edited} />
    </Section>
  );
}
