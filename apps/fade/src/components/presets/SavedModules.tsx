import type { ModuleSettings } from "@shikanime-studio/images";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { findPlugin } from "../../lib/plugins/plugins";

interface SavedModulesProps {
  /** What was done to the photo. */
  look: ModuleSettings;
  leftOut: ReadonlySet<string>;
  onLeaveOut: (id: string, isLeftOut: boolean) => void;
}

/** Which of what was done to the photo goes into a preset. */
export function SavedModules({ look, leftOut, onLeaveOut }: SavedModulesProps) {
  const t = useWords();
  const words = useModuleWords();
  return (
    <section className="flex flex-col gap-2">
      <h3 className="studio-label m-0">{t("presets.what")}</h3>
      {Object.keys(look).map((id) => {
        const plugin = findPlugin(id);
        return (
          <CheckboxInput
            key={id}
            label={plugin ? words.label(plugin) : id}
            value={!leftOut.has(id)}
            onChange={(isIn) => onLeaveOut(id, !isIn)}
          />
        );
      })}
      <p className="studio-setting__hint">{t("presets.leftOut")}</p>
    </section>
  );
}
