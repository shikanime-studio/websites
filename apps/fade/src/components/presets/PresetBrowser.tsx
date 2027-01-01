import type { FileItem } from "../../lib/photos/fs";
import type { PresetFilter, ShownPreset } from "../../lib/presets/preset-list";
import { useAtomValue } from "@effect/atom-react";
import { StudioLongList } from "@shikanime-studio/design/list";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { givePresetAtom, presetListAtom } from "../../lib/presets/preset-atoms";
import { filtersFor, isAsked } from "../../lib/presets/preset-list";
import { NoPresetTile } from "./NoPresetTile";
import { PresetCard } from "./PresetCard";
import { PresetFilters } from "./PresetFilters";
import { PresetStrength } from "./PresetStrength";
import { SaveTile } from "./SaveTile";

const Everything: PresetFilter = { _tag: "all" };

interface PresetBrowserProps {
  fileItem: FileItem;
  onSave: () => void;
}

/** All presets, to look through once a row is not enough. */
export function PresetBrowser(props: PresetBrowserProps) {
  const presets = useAtomValue(presetListAtom);
  const isGiven = useAtomValue(givePresetAtom) !== null;
  const [wanted, setWanted] = useState(Everything);
  // The last one of a group can go while the group is shown.
  const isThere = presets.some((preset) => isAsked(wanted, preset));
  const asked = isThere ? wanted : Everything;
  return (
    <div className="flex flex-col gap-3">
      <PresetFilters
        asked={asked}
        filters={filtersFor(presets)}
        onAsk={setWanted}
      />
      {isGiven && <Strength />}
      <PresetCards
        {...props}
        presets={presets.filter((preset) => isAsked(asked, preset))}
      />
    </div>
  );
}

function Strength() {
  const t = useWords();
  return (
    <div className="flex items-center gap-3">
      <span className="text-secondary text-xs">{t("presets.strength")}</span>
      <PresetStrength />
    </div>
  );
}

function PresetCards({
  fileItem,
  onSave,
  presets,
}: PresetBrowserProps & { presets: readonly ShownPreset[] }) {
  const t = useWords();
  return (
    <StudioLongList
      aria-label={t("presets.show.all")}
      className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2 p-0"
      items={["save", "none", ...presets] as const}
      keyOf={(shown) => (typeof shown === "string" ? shown : shown.id)}
    >
      {(shown, place) => {
        if (typeof shown !== "string") {
          return <PresetCard {...{ fileItem, place }} preset={shown} />;
        }
        return (
          <li {...place} className="h-32">
            {shown === "save" ? (
              <SaveTile fileItem={fileItem} onSave={onSave} />
            ) : (
              <NoPresetTile fileItem={fileItem} />
            )}
          </li>
        );
      }}
    </StudioLongList>
  );
}
