import type { FileItem } from "../../lib/photos/fs";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { LayoutGrid } from "lucide-react";
import { useEffect, useRef } from "react";
import { usePresetName } from "../../hooks/presets/usePresetName";
import { useWords } from "../../i18n/messages";
import { givePresetAtom, presetListAtom } from "../../lib/presets/preset-atoms";
import { NoPreset } from "../../lib/presets/preset-picture-atoms";
import { PresetTile } from "./PresetTile";
import { SaveTile } from "./SaveTile";

interface PresetStripProps {
  fileItem: FileItem;
  onSave: () => void;
  /** Shows them all, with what they are sorted by. */
  onAll: () => void;
}

const itemClass = "h-full w-18 shrink-0";

/** The presets in a row, each on the open photo. */
export function PresetStrip({ fileItem, onSave, onAll }: PresetStripProps) {
  const t = useWords();
  const nameOf = usePresetName();
  const presets = useAtomValue(presetListAtom);
  const [given, give] = useAtom(givePresetAtom);
  const ref = useRef<HTMLUListElement>(null);
  // Where another photo has a preset too, it is in view.
  useEffect(() => {
    ref.current
      ?.querySelector("[aria-pressed=true]")
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [fileItem]);
  return (
    <ul
      ref={ref}
      aria-label={t("presets")}
      className="bg-surface scrollbar-thin m-0 flex h-full min-w-0 flex-1 list-none gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-2 py-1"
    >
      <li className={itemClass}>
        <SaveTile fileItem={fileItem} onSave={onSave} />
      </li>
      <li className={itemClass}>
        <PresetTile
          fileItem={fileItem}
          id={NoPreset}
          name={t("presets.none")}
          look="none"
          isGiven={given === null}
          onGive={() => give(null)}
        />
      </li>
      {presets.map((preset) => (
        <li key={preset.id} className={itemClass}>
          <PresetTile
            fileItem={fileItem}
            id={preset.id}
            name={nameOf(preset)}
            look={preset}
            isGiven={given?.id === preset.id}
            onGive={() => give({ ...preset, name: nameOf(preset) })}
          />
        </li>
      ))}
      <li className={itemClass}>
        <button
          type="button"
          className="border-border-strong text-primary flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 border bg-transparent p-0 text-xs"
          onClick={onAll}
        >
          <LayoutGrid aria-hidden className="h-5 w-5" />
          {t("presets.all")}
        </button>
      </li>
    </ul>
  );
}
