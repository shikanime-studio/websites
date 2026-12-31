import type { Subject, SubjectCard } from "@shikanime-studio/sdk/subjects";
import type { SortieDraft } from "../draft";
import type { PagePolicy } from "../policy";
import { MAX_WINDOW_DAYS } from "@shikanime-studio/sorties-sdk/contract";
import { Duration } from "effect";
import { dateRange } from "../planner/zone";

/**
 * What a sortie takes from the card of what it is about. The other app owns
 * that, and says what to show of it each time it is asked: a sortie keeps only
 * which app, and the key.
 */

type Visit = Pick<PagePolicy, "visitLength">;

/** The days left to go there, from today on. */
export function daysLeft(
  { days }: Pick<SubjectCard, "days">,
  today: string,
  { visitLength }: Visit,
): SortieDraft["days"] {
  if (days === null || days.to < today) return null;
  const windowStartsOn = days.from < today ? today : days.from;
  const windowDays = dateRange(windowStartsOn, MAX_WINDOW_DAYS).filter(
    (day) => day <= days.to,
  ).length;
  return {
    windowStartsOn,
    windowDays,
    durationMinutes: Duration.toMinutes(visitLength),
  };
}

export const isOver = (
  { days }: Pick<SubjectCard, "days">,
  today: string,
): boolean => days !== null && days.to < today;

/** What a card says of a sortie about it. The rest stays as it was typed. */
export function draftFor(
  subject: Subject,
  card: SubjectCard,
  today: string,
  visit: Visit,
): Partial<SortieDraft> {
  const { title, place, point, timezone } = card;
  return {
    title: title.slice(0, 120),
    days: daysLeft(card, today, visit),
    place: place
      ? { label: place, lat: point?.lat ?? null, lon: point?.lng ?? null }
      : null,
    about: { ...subject, title, timezone },
  };
}
