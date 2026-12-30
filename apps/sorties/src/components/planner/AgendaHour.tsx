import type { CSSProperties } from "react";
import type { HourLook } from "../../lib/planner/agenda";
import { useWords } from "../../i18n/messages";

/** Tells the style sheet which part of the people is busy, from 0 to 1. */
const shade = (busy: number): CSSProperties & { "--busy": number } => ({
  "--busy": busy,
});

/** An hour of a day, which a press sets as the start. */
export function AgendaHour({
  name,
  look,
  busy,
  total,
  isDisabled,
  onChoose,
}: {
  /** The day and the time. */
  name: string;
  look: HourLook;
  busy: number;
  total: number;
  isDisabled: boolean;
  onChoose: (() => void) | null;
}) {
  const t = useWords();
  const free = total - busy;
  const label =
    look === "read"
      ? t("plan.slot", {
          when: name,
          free: String(free),
          total: String(total),
        })
      : name;
  const drawn = {
    className: `calendar-cell calendar-cell--${look}`,
    style: shade(total > 0 ? busy / total : 0),
    title: label,
  };
  return onChoose ? (
    <span className="contents" role="gridcell">
      <button
        {...drawn}
        aria-label={label}
        aria-pressed={look === "chosen"}
        disabled={isDisabled || look === "past"}
        onClick={onChoose}
        type="button"
      />
    </span>
  ) : (
    <span {...drawn} aria-label={label} role="cell" />
  );
}
