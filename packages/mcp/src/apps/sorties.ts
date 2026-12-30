import type { ToolDefinition } from "./inputs";
import { Schema } from "effect";
import { whole } from "./inputs";

/**
 * What an assistant can ask of Sorties. Nothing here writes to anybody: to
 * invite people and to choose the date stays with the user.
 */

const SortieId = Schema.String.annotate({
  description: "The id of a sortie, as list_sorties gives it",
});

const text = (longest: number, description: string) =>
  Schema.String.check(Schema.isMaxLength(longest)).annotate({ description });

const Day = Schema.String.check(
  Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/),
).annotate({ description: "The first day that suits, as YYYY-MM-DD" });

const days = whole(1, 28, "How many days to look for a date in");
const minutes = whole(30, 900, "How long it lasts, in minutes");

export const tools = {
  list_sorties: {
    edits: false,
    title: "List sorties",
    description:
      "The shoots and outings that the user runs, asked for or takes part in: what, when, where, how far along, and the address of the page. The one that changed last comes first.",
    input: Schema.Struct({}),
  },
  get_sortie: {
    edits: false,
    title: "Get a sortie",
    description:
      "One sortie with its notes, characters, what it is about in another app, such as reiya:<id of a convention>, the names of who takes part, and the days that a date is looked for in. Email addresses and calendars are left out.",
    input: Schema.Struct({ sortie: SortieId }),
  },
  create_sortie: {
    edits: true,
    title: "Create a sortie",
    description:
      "Start a sortie that the user runs. Nobody is told of it: the user invites people on its page, whose address this gives.",
    input: Schema.Struct({
      title: Schema.String.check(
        Schema.isMinLength(1),
        Schema.isMaxLength(120),
        Schema.isPattern(/\S/),
      ).annotate({ description: "What it is, in a few words" }),
      kind: Schema.optionalKey(
        Schema.Literals(["shoot", "outing"]).annotate({
          description: "outing when left out",
        }),
      ),
      notes: Schema.optionalKey(
        text(2000, "What to know about it, such as what to bring"),
      ),
      place: Schema.optionalKey(text(200, "Where, by its name or address")),
      firstDay: Schema.optionalKey(Day),
      days: Schema.optionalKey(days),
      minutes: Schema.optionalKey(minutes),
    }),
  },
  set_notes: {
    edits: true,
    title: "Change the notes",
    description:
      "Put these notes in the place of those of a sortie that the user runs. Read them with get_sortie first, to keep what is still right.",
    input: Schema.Struct({
      sortie: SortieId,
      notes: text(2000, "All of the new notes"),
    }),
  },
  set_place: {
    edits: true,
    title: "Change the place",
    description: "Say where a sortie is that the user runs.",
    input: Schema.Struct({
      sortie: SortieId,
      place: text(200, "Its name or address. Empty for none"),
    }),
  },
  set_days: {
    edits: true,
    title: "Change the days",
    description:
      "Say which days to look for a date in, for a sortie that the user runs. It does not choose the date.",
    input: Schema.Struct({
      sortie: SortieId,
      firstDay: Day,
      days,
      minutes,
    }),
  },
} as const satisfies Record<string, ToolDefinition>;
