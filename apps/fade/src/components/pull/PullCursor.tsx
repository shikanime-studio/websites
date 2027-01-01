import type { Rgb } from "@shikanime-studio/images";
import type { ReactNode } from "react";
import type { Point } from "../../lib/photos/zoom";
import type { Hold } from "../../lib/pull/hold";
import type { Reading } from "../../lib/pull/pull";
import { Text } from "@astryxdesign/core/Text";
import { useMemo, useState } from "react";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { directionOf, Hues } from "../../lib/edits/wheel";
import { colorAt } from "../../lib/photos/pixel";
import { readingOf } from "../../lib/pull/hold";

interface PullCursorProps {
  readonly bitmap: ImageBitmap;
  readonly hold: Exclude<Hold, { _tag: "Free" }>;
  /** Where the pointer is, in pixels of what the photo is in. */
  readonly place: Point;
  /** The side of the cursor with room for words. */
  readonly side: Side;
}

type Side = "left" | "right";

/** The cursor of a drag: the color it began with, and what came of it. */
export function PullCursor({ bitmap, hold, place, side }: PullCursorProps) {
  const t = useWords();
  const { at } = hold;
  const [before] = useState(() => colorAt(bitmap, at));
  const now = useMemo(() => colorAt(bitmap, at), [bitmap, at]);
  const reading = readingOf(hold);
  return (
    <div
      // A finger would cover it, so there it is above.
      className="pointer-events-none absolute [--lift:0rem] pointer-coarse:[--lift:3.5rem]"
      style={{
        // It stays in sight when the pointer leaves the photo.
        left: `clamp(3.5rem, ${place.x}px, 100% - 3.5rem)`,
        top: `clamp(3.5rem, ${place.y}px - var(--lift), 100% - 3.5rem)`,
      }}
    >
      {reading?.kind === "hue" && <Ring {...reading} />}
      <Drop before={before} now={now} />
      <Words side={side}>
        {reading && <Amount reading={reading} />}
        {hold._tag === "Empty" && (
          <Text type="label">
            <span role="status">{t("pull.gray")}</span>
          </Text>
        )}
      </Words>
    </div>
  );
}

const css = (color: Rgb) =>
  `rgb(${color.map((part) => Math.round(part * 255)).join(" ")})`;

/** Half of it is the color before, and half the color now. */
function Drop({ before, now }: { before: Rgb; now: Rgb }) {
  return (
    <div
      data-drop
      className="absolute flex h-10 w-10 -translate-1/2 overflow-hidden rounded-full border-2 border-white shadow-[0_0_3px_black]"
    >
      <span className="flex-1" style={{ backgroundColor: css(before) }} />
      <span className="flex-1" style={{ backgroundColor: css(now) }} />
    </div>
  );
}

function Words({ side, children }: { side: Side; children: ReactNode }) {
  return (
    <div
      className={`bg-surface border-border absolute -translate-y-1/2 border px-2 py-1 whitespace-nowrap empty:hidden ${side === "left" ? "right-14" : "left-14"}`}
    >
      {children}
    </div>
  );
}

function Amount({ reading }: { reading: Reading }) {
  const amount = useAmount();
  const isMore = reading.kind === "level" && reading.level > 0;
  const value = reading.kind === "level" ? reading.level : reading.amount;
  return (
    <Text type="label" hasTabularNumbers>
      {`${isMore ? "+" : ""}${amount(value)}`}
    </Text>
  );
}

/** The colors around the cursor, and the one that the drag goes to. */
function Ring({ hue, amount }: Extract<Reading, { kind: "hue" }>) {
  const { x, y } = directionOf(hue);
  return (
    <div className="absolute h-24 w-24 -translate-1/2">
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: Hues,
          // Only its edge, so that the photo can be seen.
          mask: "radial-gradient(closest-side, transparent 80%, black 82%)",
        }}
      />
      {amount > 0 && (
        <span
          className="absolute h-3 w-3 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_2px_black]"
          style={{ left: `${50 + x * 46}%`, top: `${50 + y * 46}%` }}
        />
      )}
    </div>
  );
}
