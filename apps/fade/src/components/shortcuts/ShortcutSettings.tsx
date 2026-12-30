import { Button } from "@astryxdesign/core/Button";
import { useCustomHotkeys } from "@tanstack/react-hotkeys";
import { useWords } from "../../i18n/messages";
import { ShortcutIds } from "../../lib/shortcuts/shortcuts";
import { ShortcutRow } from "./ShortcutRow";

/** Every shortcut of Fade, to change its keys. */
export function ShortcutSettings() {
  const t = useWords();
  const { customHotkeys, resetCustomHotkeys } = useCustomHotkeys();
  return (
    <>
      <p className="studio-setting__hint">{t("shortcuts.why")}</p>
      <ul className="m-0 list-none p-0">
        {ShortcutIds.map((id) => (
          <ShortcutRow key={id} id={id} />
        ))}
      </ul>
      <div className="mt-4">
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
