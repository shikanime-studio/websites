import type { ToldNews } from "@shikanime-studio/accounts-sdk/news";
import type { Effect } from "effect";
import type { MessageKey } from "../../i18n/messages";
import { newsWords } from "@shikanime-studio/accounts-sdk/newsroom";
import { Context, Struct } from "effect";
import { wordIn } from "../../i18n/messages";
import { formatShootDate } from "../format";

/**
 * Everything that people are told about a sortie, and what each is about.
 * What is told again about the same thing takes the place of the last.
 */
const subjects = {
  sortie_requested: "status",
  sortie_accepted: "status",
  sortie_scheduled: "status",
  photos_added: "photos",
  photos_ready: "photos",
  files_ready: "files",
} as const;

export type SortieNewsKind = keyof typeof subjects;

const titleOf = {
  sortie_requested: "notif.sortie_requested",
  sortie_accepted: "notif.sortie_accepted",
  sortie_scheduled: "notif.sortie_scheduled",
  photos_added: "notif.photos_added",
  photos_ready: "notif.photos_ready",
  files_ready: "notif.files_ready",
} as const satisfies Record<SortieNewsKind, MessageKey>;

export const sortieNewsKinds = Struct.keys(subjects);

export interface NewsSortie {
  readonly id: string;
  readonly title: string;
  readonly startsLocal: string | null;
}

/** What someone reads about a sortie, in every language. */
export const sortieNews = (
  kind: SortieNewsKind,
  { id, title, startsLocal }: NewsSortie,
  /** Who caused it, where that matters. */
  by?: string,
): ToldNews => ({
  words: newsWords((language) => ({
    title: wordIn(language, titleOf[kind]),
    body: [
      by,
      title,
      kind === "sortie_scheduled" && startsLocal !== null
        ? formatShootDate(startsLocal, language)
        : undefined,
    ]
      .filter(Boolean)
      .join(" · "),
  })),
  path: `/sorties/${id}`,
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
 * Said once about each person on a sortie, and never again: someone who goes
 * in and out of a tunnel is not news. It does not say where they are.
 */
export const positionNews = (
  kind: PositionNewsKind,
  { id, title }: Pick<NewsSortie, "id" | "title">,
  person: { readonly id: string; readonly name: string },
): ToldNews => ({
  words: newsWords((language) => ({
    title: wordIn(language, aboutPosition[kind]),
    body: `${person.name} · ${title}`,
  })),
  path: `/sorties/${id}`,
  key: `${kind}/${id}/${person.id}`,
  replaces: false,
});

/** Tells people, by their ids here. Nothing waits for it, nor fails with it. */
export class Teller extends Context.Service<
  Teller,
  (userIds: readonly string[], news: ToldNews) => Effect.Effect<void>
>()("@shikanime-studio/sorties/Teller") {}
