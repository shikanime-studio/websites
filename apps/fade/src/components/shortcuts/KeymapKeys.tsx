import type { Keymap } from "../../lib/shortcuts/keymaps";
import { useFormatForDisplay } from "@tanstack/react-hotkeys";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { changedBy } from "../../lib/shortcuts/keymaps";
import { ShortcutNames } from "../../lib/shortcuts/shortcuts";

/** What a keymap does by other keys than Fade. */
export function KeymapKeys({ keymap }: { keymap: Keymap }) {
  const t = useWords();
  const format = useFormatForDisplay();
  const title = useId();
  return (
    <section aria-labelledby={title} className="flex flex-col gap-2">
      <h2 className="studio-label m-0" id={title}>
        {t("keymap.changes")}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
        {changedBy(keymap).map(({ id, hotkey }) => (
          <li key={id} className="flex justify-between gap-4">
            <span>{t(ShortcutNames[id])}</span>
            <kbd className="shrink-0" dir="ltr">
              {hotkey === null ? t("shortcut.none") : format(hotkey)}
            </kbd>
          </li>
        ))}
      </ul>
    </section>
  );
}
