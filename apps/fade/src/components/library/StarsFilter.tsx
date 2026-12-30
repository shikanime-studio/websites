import type { StarsWanted } from "../../lib/library/filter";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom } from "@effect/atom-react";
import { Star } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { filterAtom } from "../../lib/library/shown-atoms";

const Counts = [1, 2, 3, 4, 5] as const;

/** At least so many stars, or none at all. */
export function StarsFilter() {
  const t = useWords();
  const [filter, setFilter] = useAtom(filterAtom);
  const { stars } = filter;
  const ask = (wanted: StarsWanted) =>
    setFilter({ ...filter, stars: stars === wanted ? "any" : wanted });
  return (
    <div
      role="group"
      aria-label={t("filter.stars")}
      className="flex flex-col gap-1"
    >
      <Text type="supporting">{t("filter.stars")}</Text>
      <div className="flex flex-wrap items-center gap-1">
        {Counts.map((count) => {
          const isFilled = typeof stars === "number" && count <= stars;
          return (
            <ToggleButton
              key={count}
              icon={
                <Star
                  aria-hidden
                  className={`h-4 w-4 ${isFilled ? "fill-current" : ""}`}
                />
              }
              isIconOnly
              isPressed={stars === count}
              label={t("filter.atLeast", { count })}
              tooltip={t("filter.atLeast", { count })}
              onPressedChange={() => ask(count)}
              size="sm"
            />
          );
        })}
        <ToggleButton
          isPressed={stars === "none"}
          label={t("filter.unrated")}
          onPressedChange={() => ask("none")}
          size="sm"
        />
      </div>
    </div>
  );
}
