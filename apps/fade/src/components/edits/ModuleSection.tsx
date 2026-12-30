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
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { Section } from "../controls/CollapsibleSection";
import { ModuleControls } from "./ModuleControls";

/** The settings of one plugin, on the chosen overlay if it can have them. */
export function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
  const t = useWords();
  const modules = useModuleWords();
  const { step } = useEditWords();
  const layer = useAtomValue(moduleLayerAtom(plugin.id));
  const { collapsedModules = [] } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const isAlone = use(AloneContext);
  if (!layer) return null;
  const { maskedName, ...edited } = layer;
  const others = collapsedModules.filter((id) => id !== plugin.id);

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
      isOpen={!collapsedModules.includes(plugin.id)}
      onOpenChange={(isOpen) =>
        setSetting({
          _tag: "set",
          id: "collapsedModules",
          value: isOpen ? others : [...others, plugin.id],
        })
      }
    >
      <ModuleControls plugin={plugin} {...edited} />
    </Section>
  );
}
