import type { Module } from "../../lib/plugins/modules";
import { useContentLines } from "../../hooks/market/useContentLines";
import { useWords } from "../../i18n/messages";

/** What a preset sets, here or in the marketplace. */
function presetOf(module: Module) {
  if (module._tag === "preset") return module.preset.modules;
  const listed = module._tag === "new" ? module.listed : undefined;
  return listed?._tag === "preset" ? listed.modules : undefined;
}

/** Where a preset puts the sliders of Fade. */
export function ModuleSettingsList({ module }: { module: Module }) {
  const t = useWords();
  const linesOf = useContentLines();
  const modules = presetOf(module);
  if (!modules) return null;
  return (
    <>
      <h3>{t("moduleGuide.settings")}</h3>
      <ul>
        {linesOf({ _tag: "preset", modules }).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </>
  );
}
