import type { ReactNode } from "react";
import type { Reading } from "../../lib/pull/pull";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { directionOf, Hues } from "../../lib/edits/wheel";
import { shownPlaceAtom } from "../../lib/photos/zoom-atoms";
import { readingOf } from "../../lib/pull/hold";
import { holdAtom } from "../../lib/pull/pull-atoms";

/** Where a drag on the photo began, and what it came to. */
export function PullMark() {
  const t = useWords();
  const hold = useAtomValue(holdAtom);
  const shown = useAtomValue(shownPlaceAtom);
  const reading = readingOf(hold);
  const isEmpty = hold._tag === "Empty";
  if (!shown || hold._tag === "Free" || (!reading && !isEmpty)) return null;
  const { place, ratio } = shown;
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: (place.left + hold.at.x * place.width) / ratio,
        top: (place.top + hold.at.y * place.height) / ratio,
      }}
    >
      <span className="absolute h-3 w-3 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_2px_black]" />
      {isEmpty && (
        <Label>
          <span role="status">{t("pull.gray")}</span>
        </Label>
      )}
      {reading?.kind === "level" && <Level {...reading} />}
      {reading?.kind === "hue" && <Ring {...reading} />}
    </div>
  );
}

/** Over the finger, which would cover it. */
function Label({ children }: { children: ReactNode }) {
  return (
    <div className="bg-surface border-border absolute bottom-10 -translate-x-1/2 border px-2 py-1 whitespace-nowrap">
      <Text type="label" hasTabularNumbers>
        {children}
      </Text>
    </div>
  );
}

function Level({ level }: Extract<Reading, { kind: "level" }>) {
  const amount = useAmount();
  return <Label>{`${level > 0 ? "+" : ""}${amount(level)}`}</Label>;
}

/** The colors around the place, to see which way each is. */
function Ring({ hue, amount }: Extract<Reading, { kind: "hue" }>) {
  const { x, y } = directionOf(hue);
  return (
    <div className="absolute h-36 w-36 -translate-1/2">
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: Hues,
          // Only its edge, so that the photo can be seen.
          mask: "radial-gradient(closest-side, transparent 88%, black 89%)",
        }}
      />
      <span
        data-puck
        className="absolute h-3 w-3 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_2px_black]"
        style={{
          left: `${50 + x * amount * 46}%`,
          top: `${50 + y * amount * 46}%`,
        }}
      />
    </div>
  );
}
