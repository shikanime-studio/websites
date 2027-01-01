import type { AddedEffect } from "@shikanime-studio/images";
import type { Module } from "../../lib/plugins/modules";
import { useContentLines } from "../../hooks/market/useContentLines";
import { useWords } from "../../i18n/messages";

interface ModuleSettingsListProps {
  module: Module;
  effect: AddedEffect | null;
}

/** What a preset sets, here or in the marketplace. */
function presetOf(module: Module) {
  if (module._tag === "preset") return module.preset.modules;
  const listed = module._tag === "new" ? module.listed : undefined;
  return listed?._tag === "preset" ? listed.modules : undefined;
}

/** The sliders of an effect, or where a preset puts those of Fade. */
export function ModuleSettingsList({
  module,
  effect,
}: ModuleSettingsListProps) {
  const t = useWords();
  const linesOf = useContentLines();
  const modules = presetOf(module);
  const sliders = Object.values(effect?.declaration.sliders ?? {});
  const lines = modules
    ? linesOf({ _tag: "preset", modules })
    : sliders.map(({ group, label }) => (group ? `${group}, ${label}` : label));
  if (lines.length === 0) return null;
  return (
    <>
      <h2>{t(modules ? "moduleGuide.settings" : "moduleGuide.sliders")}</h2>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </>
  );
}
