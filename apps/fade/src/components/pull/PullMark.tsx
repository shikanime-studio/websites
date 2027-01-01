import type { Point } from "../../lib/photos/zoom";
import { useAtomValue } from "@effect/atom-react";
import { PAGE_POLICY } from "../../lib/config";
import { viewportAtom } from "../../lib/photos/viewport-atoms";
import { shownPlaceAtom } from "../../lib/photos/zoom-atoms";
import { holdAtom } from "../../lib/pull/pull-atoms";
import { PullCursor } from "./PullCursor";

/** What the cursor takes to the right, in pixels, with a number or words. */
const NumberRoom = 130;
const WordsRoom = 260;

/** Where a drag on the photo began, and the cursor that it is done with. */
export function PullMark({ bitmap }: { bitmap: ImageBitmap }) {
  const hold = useAtomValue(holdAtom);
  const shown = useAtomValue(shownPlaceAtom);
  const viewport = useAtomValue(viewportAtom);
  if (!shown || !viewport || hold._tag === "Free") return null;
  const { place, ratio } = shown;
  const { at, went } = hold;
  const from: Point = {
    x: (place.left + at.x * place.width) / ratio,
    y: (place.top + at.y * place.height) / ratio,
  };
  const room = hold._tag === "Empty" ? WordsRoom : NumberRoom;
  const { reach } = PAGE_POLICY.pull;
  const to: Point = {
    x: from.x + went.across * reach,
    y: from.y - went.up * reach,
  };
  return (
    <>
      <span
        className="pointer-events-none absolute h-3 w-3 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_2px_black]"
        style={{ left: from.x, top: from.y }}
      />
      <PullCursor
        key={`${at.x} ${at.y}`}
        bitmap={bitmap}
        hold={hold}
        place={to}
        side={to.x + room > viewport.width / ratio ? "left" : "right"}
      />
    </>
  );
}
