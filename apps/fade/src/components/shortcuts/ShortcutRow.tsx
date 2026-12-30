import type { ShortcutId } from "../../lib/shortcuts/shortcuts";
import { Button } from "@astryxdesign/core/Button";
import { StudioIconButton } from "@shikanime-studio/design";
import { useFormatForDisplay } from "@tanstack/react-hotkeys";
import { RotateCcw, X } from "lucide-react";
import { useShortcut } from "../../hooks/shortcuts/useShortcut";
import { useWords } from "../../i18n/messages";
import { ShortcutNames } from "../../lib/shortcuts/shortcuts";

type Shortcut = ReturnType<typeof useShortcut>;

/** One shortcut: what it does, and its keys, which a press changes. */
export function ShortcutRow({ id }: { id: ShortcutId }) {
  const t = useWords();
  const format = useFormatForDisplay();
  const shortcut = useShortcut(id);
  const { hotkey, isRecording, isChanged } = shortcut;
  const name = t(ShortcutNames[id]);
  const keys = hotkey === null ? t("shortcut.none") : format(hotkey);
  return (
    <li className="mt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="studio-setting__name min-w-0">{name}</span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button
            label={
              isRecording
                ? t("shortcut.press")
                : t("shortcut.change", { name, keys })
            }
            onClick={shortcut.record}
            size="sm"
            variant="secondary"
          >
            {isRecording ? t("shortcut.press") : <kbd dir="ltr">{keys}</kbd>}
          </Button>
          <StudioIconButton
            icon={<RotateCcw className="h-4 w-4" />}
            isDisabled={!isChanged}
            label={t("shortcut.reset", { name })}
            onClick={shortcut.reset}
            size="sm"
            variant="ghost"
          />
          <StudioIconButton
            icon={<X className="h-4 w-4" />}
            isDisabled={hotkey === null}
            label={t("shortcut.remove", { name })}
            onClick={shortcut.remove}
            size="sm"
            variant="ghost"
          />
        </div>
      </div>
      <Answer shortcut={shortcut} />
    </li>
  );
}

/** What there is to know while the keys change, and the choice it leaves. */
function Answer({ shortcut }: { shortcut: Shortcut }) {
  const { trouble, isRecording, takeOver, keep } = shortcut;
  const t = useWords();
  const format = useFormatForDisplay();
  const say = () => {
    switch (trouble._tag) {
      case "taken":
        return t("shortcut.taken", {
          keys: format(trouble.hotkey),
          name: trouble.by.map((id) => t(ShortcutNames[id])).join(", "),
        });
      case "refused":
        return t("shortcut.refused");
      case "none":
        return isRecording ? t("shortcut.recording") : "";
    }
  };
  return (
    <>
      <p className="studio-setting__hint" role="status">
        {say()}
      </p>
      {trouble._tag === "taken" && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button
            label={t("shortcut.takeOver")}
            onClick={takeOver}
            size="sm"
            variant="primary"
          />
          <Button
            label={t("shortcut.keep")}
            onClick={keep}
            size="sm"
            variant="ghost"
          />
        </div>
      )}
    </>
  );
}
