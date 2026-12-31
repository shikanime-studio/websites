import type { ToldNews } from "@shikanime-studio/accounts-sdk/news";
import type { Effect } from "effect";
import type { MessageKey } from "../../i18n/messages";
import { newsWords } from "@shikanime-studio/accounts-sdk/newsroom";
import { Context, Struct } from "effect";
import { wordIn } from "../../i18n/messages";
import { formatSortieDate } from "../format";

/**
 * Everything that people are told about a sortie, and what each is about.
 * What is told again about the same thing takes the place of the last.
 */
const subjects = {
  sortie_scheduled: "status",
  files_ready: "files",
} as const;

export type SortieNewsKind = keyof typeof subjects;

const titleOf = {
  sortie_scheduled: "notif.sortie_scheduled",
  files_ready: "notif.files_ready",
} as const satisfies Record<SortieNewsKind, MessageKey>;

export const sortieNewsKinds = Struct.keys(subjects);

export interface NewsSortie {
  readonly id: string;
  readonly title: string;
  readonly shareToken: string;
  readonly startsLocal: string | null;
}

/** What someone reads about a sortie, in every language. */
export const sortieNews = (
  kind: SortieNewsKind,
  { id, title, shareToken, startsLocal }: NewsSortie,
): ToldNews => ({
  words: newsWords((language) => ({
    title: wordIn(language, titleOf[kind]),
    body: [
      title,
      kind === "sortie_scheduled" && startsLocal !== null
        ? formatSortieDate(startsLocal, language)
        : undefined,
    ]
      .filter(Boolean)
      .join(" · "),
  })),
  path: `/s/${shareToken}`,
  key: `${subjects[kind]}/${id}`,
  replaces: true,
});

/** What people are told about someone who shares where they are. */
const aboutPosition = {
  position_shared: "notif.position_shared",
  arrived: "notif.arrived",
} as const satisfies Record<string, MessageKey>;

export type PositionNewsKind = keyof typeof aboutPosition;

/**
 * Said once for each time that someone shares: going in and out of a tunnel is
 * not news. It does not say where they are.
 */
export const positionNews = (
  kind: PositionNewsKind,
  { id, title, shareToken }: Pick<NewsSortie, "id" | "shareToken" | "title">,
  person: {
    readonly id: string;
    readonly name: string;
    /** When they began to share. */
    readonly since: number;
  },
): ToldNews => ({
  words: newsWords((language) => ({
    title: wordIn(language, aboutPosition[kind]),
    body: `${person.name} · ${title}`,
  })),
  path: `/s/${shareToken}`,
  key: `${kind}/${id}/${person.id}/${String(person.since)}`,
  replaces: false,
});

/** Tells people, by their ids here. Nothing waits for it, nor fails with it. */
export class Teller extends Context.Service<
  Teller,
  (userIds: readonly string[], news: ToldNews) => Effect.Effect<void>
>()("@shikanime-studio/sorties/Teller") {}
