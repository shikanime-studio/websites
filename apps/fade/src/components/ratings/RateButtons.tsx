import type { LucideIcon } from "lucide-react";
import type { Flag, Rating, StarCount } from "../../lib/ratings/ratings";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { Ban, Flag as FlagIcon, Star } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { StarCounts, starsAfterPress } from "../../lib/ratings/ratings";

const Marks = [
  { flag: "picked", Icon: FlagIcon },
  { flag: "rejected", Icon: Ban },
] as const satisfies ReadonlyArray<{ flag: Flag; Icon: LucideIcon }>;

interface RateButtonsProps {
  rating: Rating;
  /** What is rated, where there is more than one on the page. */
  label?: string;
  onStars: (stars: StarCount) => void;
  /** The mark that was pressed, also when the photo has it already. */
  onFlag: (flag: Flag) => void;
}

/** The stars and marks of Fade, the same wherever photos are rated. */
export function RateButtons({
  rating,
  label,
  onStars,
  onFlag,
}: RateButtonsProps) {
  const t = useWords();
  return (
    <div
      role="group"
      aria-label={label ?? t("rating")}
      className="flex flex-wrap items-center justify-center gap-x-2"
    >
      <div className="flex">
        {StarCounts.filter((count) => count > 0).map((count) => (
          <StarButton
            key={count}
            count={count}
            stars={rating.stars}
            onPress={onStars}
          />
        ))}
      </div>
      <div className="flex">
        {Marks.map((mark) => (
          <MarkButton
            key={mark.flag}
            {...mark}
            now={rating.flag}
            onPress={onFlag}
          />
        ))}
      </div>
    </div>
  );
}

function StarButton({
  count,
  stars,
  onPress,
}: {
  count: StarCount;
  stars: StarCount;
  onPress: (stars: StarCount) => void;
}) {
  const t = useWords();
  const isFilled = count <= stars;
  return (
    <ToggleButton
      icon={
        <Star
          aria-hidden
          className={`h-4 w-4 ${isFilled ? "fill-current" : ""}`}
        />
      }
      isIconOnly
      isPressed={count === stars}
      label={t("rating.stars", { count })}
      tooltip={t("rating.stars", { count })}
      onPressedChange={() => onPress(starsAfterPress(stars, count))}
      size="sm"
    />
  );
}

function MarkButton({
  flag,
  Icon,
  now,
  onPress,
}: (typeof Marks)[number] & { now: Flag; onPress: (flag: Flag) => void }) {
  const t = useWords();
  const label = t(flag === "picked" ? "rating.pick" : "rating.reject");
  return (
    <ToggleButton
      icon={<Icon aria-hidden className="h-4 w-4" />}
      isIconOnly
      isPressed={now === flag}
      label={label}
      tooltip={label}
      onPressedChange={() => onPress(flag)}
      size="sm"
    />
  );
}
