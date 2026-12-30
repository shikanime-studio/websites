import type { FileItem } from "../../lib/photos/fs";
import type { PresetFilter } from "../../lib/presets/preset-list";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { givePresetAtom, presetListAtom } from "../../lib/presets/preset-atoms";
import { filtersFor, isAsked } from "../../lib/presets/preset-list";
import { NoPreset } from "../../lib/presets/preset-picture-atoms";
import { PresetCard } from "./PresetCard";
import { PresetFilters } from "./PresetFilters";
import { PresetStrength } from "./PresetStrength";
import { PresetTile } from "./PresetTile";
import { SaveTile } from "./SaveTile";

const Everything: PresetFilter = { _tag: "all" };

/** All presets, to look through once a row is not enough. */
export function PresetBrowser({
  fileItem,
  onSave,
}: {
  fileItem: FileItem;
  onSave: () => void;
}) {
  const t = useWords();
  const presets = useAtomValue(presetListAtom);
  const [given, give] = useAtom(givePresetAtom);
  const [wanted, setWanted] = useState(Everything);
  const filters = filtersFor(presets);
  // The last one of a group can go while the group is shown.
  const isThere = presets.some((preset) => isAsked(wanted, preset));
  const asked = isThere ? wanted : Everything;
  return (
    <div className="flex flex-col gap-3">
      <PresetFilters asked={asked} filters={filters} onAsk={setWanted} />
      {given && (
        <div className="flex items-center gap-3">
          <span className="text-secondary text-xs">
            {t("presets.strength")}
          </span>
          <PresetStrength />
        </div>
      )}
      <ul
        aria-label={t("presets.show.all")}
        className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2 p-0"
      >
        <li className="h-32">
          <SaveTile fileItem={fileItem} onSave={onSave} />
        </li>
        <li className="h-32">
          <PresetTile
            fileItem={fileItem}
            id={NoPreset}
            name={t("presets.none")}
            look="none"
            isGiven={given === null}
            onGive={() => give(null)}
          />
        </li>
        {presets
          .filter((preset) => isAsked(asked, preset))
          .map((preset) => (
            <PresetCard key={preset.id} fileItem={fileItem} preset={preset} />
          ))}
      </ul>
    </div>
  );
}
