import type { RenderPlugin } from "@shikanime-studio/images";
import { useAtomValue } from "@effect/atom-react";
import { lens, madeControlOf, skin } from "@shikanime-studio/images";
import { use } from "react";
import { useUnfolded } from "../../hooks/edits/useUnfolded";
import { useModuleWords } from "../../i18n/module-words";
import { AloneContext } from "../../lib/alone-context";
import { moduleLayerAtom } from "../../lib/edits/edits-atoms";
import { effectByIdAtom } from "../../lib/effects/picture-effects";
import { toolIcon } from "../../lib/icons";
import { plugins } from "../../lib/plugins/plugins";
import { Section } from "../controls/CollapsibleSection";
import { WallStraightener } from "../crop/WallStraightener";
import { EffectPicture } from "../effects/EffectPicture";
import { FillControls } from "../fill/FillControls";
import { BodyToneMatcher } from "../retouch/BodyToneMatcher";
import { ChangedMark } from "./ChangedMark";
import { ModuleControls } from "./ModuleControls";

/**
 * There are many effects, so they start as a list of names. One that someone
 * added is what they came for.
 */
const startsFolded = (plugin: RenderPlugin): boolean =>
  plugin.id !== "light" && plugins.includes(plugin);

/** The settings of one plugin, on the chosen overlay if it can have them. */
export function ModuleSection({ plugin }: { plugin: RenderPlugin }) {
  const modules = useModuleWords();
  const layer = useAtomValue(moduleLayerAtom(plugin.id));
  const { isOpen, setIsOpen } = useUnfolded(plugin.id, !startsFolded(plugin));
  const own = useAtomValue(effectByIdAtom(plugin.id));
  const isAlone = use(AloneContext);
  if (!layer) return null;

  const controls = madeControlOf(plugin) ? (
    <FillControls picture={layer.picture} />
  ) : (
    <div className="flex flex-col gap-2 max-md:portrait:gap-4">
      {own && <EffectPicture effect={own} />}
      <ModuleControls plugin={plugin} {...layer} />
      {plugin === skin && <BodyToneMatcher />}
      {plugin === lens && <WallStraightener />}
    </div>
  );
  if (isAlone) return controls;
  return (
    <Section
      title={modules.label(plugin)}
      icon={toolIcon(plugin.id)}
      mark={<ChangedMark parts={[plugin]} />}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
    >
      {controls}
    </Section>
  );
}
