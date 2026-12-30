import type { Convention } from "@shikanime-studio/reiya-sdk/conventions";
import type { SortieDraft } from "../draft";
import { MAX_WINDOW_DAYS } from "@shikanime-studio/sorties-sdk/contract";
import { dateRange } from "../planner/zone";

/** What a sortie takes from a convention that Reiya knows. */

/** Long enough to walk around, and still found in a busy day. */
const VISIT_MINUTES = 240;

/** The days left to go there, from today on. */
export function daysLeft(
  { days }: Pick<Convention, "days">,
  today: string,
): SortieDraft["days"] {
  if (days === null || days.to < today) return null;
  const windowStartsOn = days.from < today ? today : days.from;
  const windowDays = dateRange(windowStartsOn, MAX_WINDOW_DAYS).filter(
    (day) => day <= days.to,
  ).length;
  return { windowStartsOn, windowDays, durationMinutes: VISIT_MINUTES };
}

export const isOver = (
  { days }: Pick<Convention, "days">,
  today: string,
): boolean => days !== null && days.to < today;

/** What a convention says of a sortie to it. The rest stays as it was typed. */
export function draftFor(
  convention: Convention,
  today: string,
): Partial<SortieDraft> {
  const { slug, name, place, point, timezone } = convention;
  return {
    kind: "outing",
    photographer: null,
    title: name.slice(0, 120),
    days: daysLeft(convention, today),
    place: place
      ? { label: place, lat: point?.lat ?? null, lon: point?.lng ?? null }
      : null,
    convention: { slug, name, timezone },
  };
}
