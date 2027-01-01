/** What the address keeps of the page of a sortie, so that a refresh does too. */
import { Option, Schema } from "effect";

/**
 * The form that is open, one at a time: the date, the days to look in, who is
 * invited, the place, or a time to type.
 */
export const PAGE_FORMS = ["date", "days", "guests", "place", "time"] as const;
export type PageForm = (typeof PAGE_FORMS)[number];

/** Opens the field to invite people, on the way back from Accounts. */
export const GUESTS_OPEN = `?open=${"guests" satisfies PageForm}`;

/** "YYYY-MM-DD", of a day that exists. */
const Day = Schema.String.check(
  Schema.makeFilter((text) => {
    const time = Date.parse(`${text}T00:00:00Z`);
    return (
      !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text
    );
  }),
);

export interface PageSearch {
  readonly open?: PageForm;
  /** The first day of the week that the agenda shows. */
  readonly week?: string;
  /** What someone sent, whose files are shown. */
  readonly files?: string;
  /** Which of them is open, counted from one. */
  readonly file?: string;
}

const readForm = Schema.decodeUnknownOption(Schema.Literals(PAGE_FORMS));
const readDay = Schema.decodeUnknownOption(Day);
const readFiles = Schema.decodeUnknownOption(Schema.NonEmptyString);
const readPlace = Schema.decodeUnknownOption(
  Schema.String.check(Schema.isPattern(/^[1-9]\d?$/)),
);

/** What it can't read is left out, and the page opens as it does without it. */
export function readPageSearch(search: {
  open?: unknown;
  week?: unknown;
  files?: unknown;
  file?: unknown;
}): PageSearch {
  const open = Option.getOrUndefined(readForm(search.open));
  const week = Option.getOrUndefined(readDay(search.week));
  const files = Option.getOrUndefined(readFiles(search.files));
  const file = Option.getOrUndefined(readPlace(search.file));
  return {
    ...(open && { open }),
    ...(week && { week }),
    ...(files && { files }),
    ...(files && file && { file }),
  };
}
