import type { PointerEvent } from "react";
import { useAtomValue } from "@effect/atom-react";
import { useState } from "react";
import { useDuration } from "../../hooks/useDuration";
import { useWords } from "../../i18n/messages";
import {
  laneOf,
  Lanes,
  lastMinute,
  minutePaths,
  workAt,
} from "../../lib/troubleshooting/graphs";
import {
  recordAtom,
  secondAtom,
} from "../../lib/troubleshooting/troubleshooting-atoms";
import { BadMark } from "./BadMark";
import { Bars } from "./Bars";
import { TroublePart } from "./TroublePart";

interface Place {
  readonly x: number;
  readonly y: number;
}

const placeIn = (event: PointerEvent<HTMLElement>): Place => {
  const { left, top, width, height } =
    event.currentTarget.getBoundingClientRect();
  return {
    x: (event.clientX - left) / width,
    y: (event.clientY - top) / height,
  };
};

const between = Lanes.slice(1).map((_, i) => ((i + 1) * 100) / Lanes.length);

/** What Fade was busy with, as it goes by. Pointing at it says how long. */
export function LastMinute() {
  const t = useWords();
  const now = useAtomValue(secondAtom);
  const work = lastMinute(useAtomValue(recordAtom), now);
  const [place, setPlace] = useState<Place | null>(null);
  const { fine, failed } = minutePaths(work, now);
  const point = (event: PointerEvent<HTMLElement>) => setPlace(placeIn(event));
  return (
    <TroublePart title={t("trouble.minute")}>
      <div className="grid grid-cols-[auto_1fr] gap-x-2 text-xs">
        <ul className="text-secondary m-0 list-none p-0">
          {Lanes.map((lane) => (
            <li key={lane} className="h-5 leading-5">
              {t(`trouble.lane.${lane}`)}
            </li>
          ))}
        </ul>
        <div
          className="relative touch-pan-y"
          onPointerDown={point}
          onPointerLeave={() => setPlace(null)}
          onPointerMove={point}
        >
          <Bars
            bad={failed}
            label={t("trouble.minutePlot", { count: work.length })}
            lines={between}
            usual={fine}
          />
          {place && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 w-px bg-(--color-border-emphasized)"
              style={{ left: `${place.x * 100}%` }}
            />
          )}
        </div>
        <div className="text-secondary col-start-2 flex h-5 items-center justify-between gap-2 whitespace-nowrap">
          <Pointed at={place && workAt(work, now, place)} />
          <span>{t("trouble.now")}</span>
        </div>
      </div>
    </TroublePart>
  );
}

/** What is under the pointer, in place of what is under the graph. */
function Pointed({ at }: { at: ReturnType<typeof workAt> }) {
  const t = useWords();
  const duration = useDuration();
  if (!at) return <BadMark label={t("trouble.failed")} />;
  const took = duration(at.until - at.since);
  const isOther = laneOf(at.name) === "other";
  return (
    <span className="text-primary truncate tabular-nums">
      {isOther ? `${at.name}: ${took}` : took}
      {at.ending === "failed" && `, ${t("trouble.failed")}`}
    </span>
  );
}
