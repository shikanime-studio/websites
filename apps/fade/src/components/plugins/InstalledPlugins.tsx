import { useAtomValue } from "@effect/atom-react";
import { StudioSettingsGroup } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";
import { ownEffectsAtom } from "../../lib/effects/own-effect-atoms";
import { presetsAtom } from "../../lib/presets/presets";
import { AddedPlugin } from "./AddedPlugin";
import { AddedPreset } from "./AddedPreset";
import { BuiltInPlugins } from "./BuiltInPlugins";
import { DrivePlugins } from "./DrivePlugins";

/** What someone added, and then what Fade comes with. */
export function InstalledPlugins() {
  const t = useWords();
  const effects = useAtomValue(ownEffectsAtom);
  const presets = useAtomValue(presetsAtom).filter(
    ({ origin }) => origin !== undefined,
  );
  return (
    <>
      <StudioSettingsGroup title={t("plugins.added")}>
        {effects.length + presets.length === 0 ? (
          <p className="studio-setting__hint">{t("plugins.addedNone")}</p>
        ) : (
          <ul
            aria-label={t("plugins.added")}
            className="divide-border m-0 list-none divide-y p-0"
          >
            {effects.map((effect) => (
              <AddedPlugin key={effect.key} effect={effect} />
            ))}
            {presets.map((preset) => (
              <AddedPreset key={preset.id} preset={preset} />
            ))}
          </ul>
        )}
      </StudioSettingsGroup>
      <DrivePlugins />
      <StudioSettingsGroup title={t("plugins.builtIn")}>
        <BuiltInPlugins />
      </StudioSettingsGroup>
    </>
  );
}
