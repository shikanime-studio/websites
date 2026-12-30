import type { LucideIcon } from "lucide-react";
import type { Flag, StarCount } from "../../lib/ratings/ratings";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Ban, Flag as FlagIcon, Star } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { rateAtom, shownRatingAtom } from "../../lib/ratings/rate-atoms";
import {
  flagAfterPress,
  StarCounts,
  starsAfterPress,
} from "../../lib/ratings/ratings";

const Marks = [
  { flag: "picked", Icon: FlagIcon },
  { flag: "rejected", Icon: Ban },
] as const satisfies ReadonlyArray<{ flag: Flag; Icon: LucideIcon }>;

/** Stars and marks for the photo on screen, or for all that are chosen. */
export function RateControls() {
  const t = useWords();
  return (
    <div
      role="group"
      aria-label={t("rating")}
      className="flex items-center gap-2"
    >
      <div className="flex">
        {StarCounts.filter((count) => count > 0).map((count) => (
          <StarButton key={count} count={count} />
        ))}
      </div>
      <div className="flex">
        {Marks.map((mark) => (
          <MarkButton key={mark.flag} {...mark} />
        ))}
      </div>
    </div>
  );
}

function StarButton({ count }: { count: StarCount }) {
  const t = useWords();
  const { stars } = useAtomValue(shownRatingAtom);
  const rate = useAtomSet(rateAtom);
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
      onPressedChange={() => rate({ stars: starsAfterPress(stars, count) })}
      size="sm"
    />
  );
}

function MarkButton({ flag, Icon }: (typeof Marks)[number]) {
  const t = useWords();
  const now = useAtomValue(shownRatingAtom).flag;
  const rate = useAtomSet(rateAtom);
  const label = t(flag === "picked" ? "rating.pick" : "rating.reject");
  return (
    <ToggleButton
      icon={<Icon aria-hidden className="h-4 w-4" />}
      isIconOnly
      isPressed={now === flag}
      label={label}
      tooltip={label}
      onPressedChange={() => rate({ flag: flagAfterPress(now, flag) })}
      size="sm"
    />
  );
}
