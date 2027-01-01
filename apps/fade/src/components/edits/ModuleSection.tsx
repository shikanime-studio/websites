import type { RenderPlugin } from "@shikanime-studio/images";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { madeControlOf } from "@shikanime-studio/images";
import { use } from "react";
import { useModuleWords } from "../../i18n/module-words";
import { AloneContext } from "../../lib/alone-context";
import { moduleLayerAtom } from "../../lib/edits/edits-atoms";
import { effectByIdAtom } from "../../lib/effects/picture-effects";
import { computes } from "../../lib/effects/undrawn-atoms";
import { toolIcon } from "../../lib/icons";
import { plugins } from "../../lib/plugins/plugins";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { workspaceOf } from "../../lib/workspace/workspaces";
import { Needing } from "../attention/Needing";
import { Section } from "../controls/CollapsibleSection";
import { EffectPicture } from "../effects/EffectPicture";
import { FillControls } from "../fill/FillControls";
import { ModuleControls } from "./ModuleControls";

/**
 * There are many effects, so they start as a list of names. One that someone
 * added is what they came for.
 */
const startsFolded = (plugin: RenderPlugin): boolean =>
  workspaceOf(plugin) === "effects" && plugins.includes(plugin);

/** The settings of one plugin, on the chosen overlay if it can have them. */
export function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
  const modules = useModuleWords();
  const layer = useAtomValue(moduleLayerAtom(plugin.id));
  const { openModules } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const own = useAtomValue(effectByIdAtom(plugin.id));
  const isAlone = use(AloneContext);
  if (!layer) return null;

  const settings = madeControlOf(plugin) ? (
    <FillControls picture={layer.picture} />
  ) : (
    <div className="flex flex-col gap-2 max-md:portrait:gap-4">
      {own && <EffectPicture effect={own} />}
      <ModuleControls plugin={plugin} {...layer} />
    </div>
  );
  const controls = computes(plugin) ? (
    <Needing of="effects">{settings}</Needing>
  ) : (
    settings
  );
  if (isAlone) return controls;
  return (
    <Section
      title={modules.label(plugin)}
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
      {controls}
    </Section>
  );
}
