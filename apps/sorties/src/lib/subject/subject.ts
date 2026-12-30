import type {
  Subject,
  SubjectApp,
  SubjectCard,
} from "@shikanime-studio/app/access/subjects";
import type { SortieDraft } from "../draft";
import { askApp } from "@shikanime-studio/app/access/ask";
import {
  SubjectRpcs,
  subjectsPath,
} from "@shikanime-studio/app/access/subjects";
import { Context, Effect, Layer, Schema } from "effect";
import { MAX_WINDOW_DAYS } from "../planner/planner";
import { dateRange } from "../planner/zone";

/**
 * What a sortie is about, in another app. That app owns it, and says what to
 * show of it each time it is asked: a sortie keeps only which app, and the key.
 */

/** The app did not answer, or not with a card. */
export class SubjectAway extends Schema.TaggedError<SubjectAway>()(
  "SubjectAway",
  { cause: Schema.Defect() },
) {}

export class Subjects extends Context.Service<
  Subjects,
  {
    /** Null when the app has none by this key. */
    readonly card: (
      subject: Subject,
      language: string,
    ) => Effect.Effect<SubjectCard | null, SubjectAway>;
  }
>()("@shikanime-studio/sorties/Subjects") {}

/** The apps that give cards, each at its site. */
export const subjectsAt = (sites: Readonly<Record<SubjectApp, string>>) =>
  Layer.succeed(Subjects, {
    card: ({ app, key }, language) =>
      askApp(
        SubjectRpcs,
        {
          url: `${sites[app]}${subjectsPath}`,
          token: null,
          within: "10 seconds",
        },
        (asked) => asked.card({ key, language }),
      ).pipe(Effect.mapError((cause) => new SubjectAway({ cause }))),
  });

/** Long enough to walk around, and still found in a busy day. */
const VISIT_MINUTES = 240;

/** The days left to go there, from today on. */
export function daysLeft(
  { days }: Pick<SubjectCard, "days">,
  today: string,
): SortieDraft["days"] {
  if (days === null || days.to < today) return null;
  const windowStart = days.from < today ? today : days.from;
  const windowDays = dateRange(windowStart, MAX_WINDOW_DAYS).filter(
    (day) => day <= days.to,
  ).length;
  return { windowStart, windowDays, durationMinutes: VISIT_MINUTES };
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
): Partial<SortieDraft> {
  const { title, place, point, timezone } = card;
  return {
    kind: "outing",
    title: title.slice(0, 120),
    knowsDate: false,
    date: null,
    days: daysLeft(card, today),
    place: place
      ? { label: place, lat: point?.lat ?? null, lon: point?.lng ?? null }
      : null,
    about: { ...subject, title, timezone },
  };
}
