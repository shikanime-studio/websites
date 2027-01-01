import type { MessageKey } from "../../i18n/messages";
import type { ShortcutKind } from "../../lib/shortcuts/shortcuts";
import { Button } from "@astryxdesign/core/Button";
import {
  StudioSettingsGroup,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import { useCustomHotkeys } from "@tanstack/react-hotkeys";
import { useWords } from "../../i18n/messages";
import { ShortcutKinds, shortcutsOf } from "../../lib/shortcuts/shortcuts";
import { KeymapChoice } from "./KeymapChoice";
import { ShortcutRow } from "./ShortcutRow";

const titles: Readonly<Record<ShortcutKind, MessageKey>> = {
  move: "shortcuts.move",
  rate: "shortcuts.rate",
  edit: "shortcuts.edit",
};

/** Every shortcut of Fade, to change its keys. */
export function ShortcutSettings() {
  const t = useWords();
  const { customHotkeys, resetCustomHotkeys } = useCustomHotkeys();
  return (
    <>
      <StudioSettingsRows>
        <KeymapChoice />
      </StudioSettingsRows>
      {ShortcutKinds.map((kind) => (
        <StudioSettingsGroup key={kind} level={3} title={t(titles[kind])}>
          <StudioSettingsRows>
            {shortcutsOf(kind).map((id) => (
              <ShortcutRow key={id} id={id} />
            ))}
          </StudioSettingsRows>
        </StudioSettingsGroup>
      ))}
      <div>
        <Button
          isDisabled={Object.keys(customHotkeys).length === 0}
          label={t("shortcuts.reset")}
          onClick={resetCustomHotkeys}
          size="sm"
          variant="secondary"
        />
      </div>
    </>
  );
}
