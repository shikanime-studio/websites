import type { KeyboardEvent } from "react";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { keyStep } from "../../lib/retouch/key-step";
import { retouchActionAtom } from "../../lib/retouch/retouch-atoms";

const percent = (part: number) => Math.round(part * 100);

/**
 * The brush of who has no pointer. It shows while the keyboard is on it: the
 * arrow keys move it over the photo, and Enter heals what is under it.
 */
export function SpotCursor({
  width,
  height,
  radius,
}: {
  /** Of the photo on screen, in its pixels. */
  width: number;
  height: number;
  radius: number;
}) {
  const t = useWords();
  const retouch = useAtomSet(retouchActionAtom);
  const [at, setAt] = useState({ x: 0.5, y: 0.5 });

  const press = (event: KeyboardEvent) => {
    const next = keyStep(event, at);
    if (next) setAt(next);
    else if (event.key === "Enter" || event.key === " ") {
      retouch({ _tag: "start", at });
      retouch({ _tag: "heal" });
    } else return;
    // An arrow key would also go to another photo.
    event.preventDefault();
  };

  return (
    <circle
      role="button"
      tabIndex={0}
      aria-label={t("retouch.cursor", {
        across: percent(at.x),
        down: percent(at.y),
      })}
      className="pointer-events-none opacity-0 focus-visible:opacity-100"
      cx={at.x * width}
      cy={at.y * height}
      r={radius}
      strokeWidth={2}
      vectorEffect="non-scaling-stroke"
      onKeyDown={press}
    />
  );
}
