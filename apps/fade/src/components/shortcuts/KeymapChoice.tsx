import { Selector } from "@astryxdesign/core/Selector";
import { useAtom } from "@effect/atom-react";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";
import { keymapAtom } from "../../lib/shortcuts/keymap-atoms";
import { keymaps } from "../../lib/shortcuts/keymaps";

/** What stands for no keymap, which has no id. */
const Own = "own";

/** Whose keys to start from: those of Fade, or of an app that one knows. */
export function KeymapChoice() {
  const t = useWords();
  const [keymap, choose] = useAtom(keymapAtom);
  return (
    <StudioSetting name={t("keymap")}>
      <Selector
        isLabelHidden
        label={t("keymap")}
        options={[
          { value: Own, label: t("keymap.own") },
          ...keymaps.map(({ id, name }) => ({ value: id, label: name })),
        ]}
        value={keymap?.id ?? Own}
        onChange={(id) => choose(id === Own ? undefined : id)}
      />
    </StudioSetting>
  );
}
