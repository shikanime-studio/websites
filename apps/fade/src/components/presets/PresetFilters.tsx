import type { PresetFilter } from "../../lib/presets/preset-list";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { Equal } from "effect";
import { useWords } from "../../i18n/messages";

interface PresetFiltersProps {
  filters: readonly PresetFilter[];
  asked: PresetFilter;
  onAsk: (filter: PresetFilter) => void;
}

/** Which presets to show: the favorites, those of someone, or of a group. */
export function PresetFilters({ filters, asked, onAsk }: PresetFiltersProps) {
  const t = useWords();
  const nameOf = (filter: PresetFilter): string => {
    switch (filter._tag) {
      case "group":
        return filter.group;
      case "source":
        return t(`presets.from.${filter.source}`);
      default:
        return t(`presets.show.${filter._tag}`);
    }
  };
  if (filters.length < 2) return null;
  return (
    <div
      role="group"
      aria-label={t("presets.show")}
      className="flex flex-wrap gap-1"
    >
      {filters.map((filter) => (
        <ToggleButton
          key={JSON.stringify(filter)}
          isPressed={Equal.equals(filter, asked)}
          label={nameOf(filter)}
          onPressedChange={() => onAsk(filter)}
          size="sm"
        />
      ))}
    </div>
  );
}
