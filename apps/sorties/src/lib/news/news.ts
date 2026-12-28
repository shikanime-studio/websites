import type { ToldNews } from "@shikanime-studio/app/news";
import type { Effect } from "effect";
import type { MessageKey } from "../../i18n/messages";
import { newsWords } from "@shikanime-studio/app/news/sender";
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
  sortie_completed: "status",
  sortie_delivered: "status",
  photos_added: "photos",
  photos_ready: "photos",
  files_ready: "files",
} as const;

export type SortieNewsKind = keyof typeof subjects;

const titleOf = {
  sortie_requested: "notif.sortie_requested",
  sortie_accepted: "notif.sortie_accepted",
  sortie_scheduled: "notif.sortie_scheduled",
  sortie_completed: "notif.sortie_completed",
  sortie_delivered: "notif.sortie_delivered",
  photos_added: "notif.photos_added",
  photos_ready: "notif.photos_ready",
  files_ready: "notif.files_ready",
} as const satisfies Record<SortieNewsKind, MessageKey>;

export const sortieNewsKinds = Struct.keys(subjects);

export interface NewsSortie {
  readonly id: number;
  readonly title: string;
  readonly shootingDate: string | null;
}

/** What someone reads about a sortie, in every language. */
export const sortieNews = (
  kind: SortieNewsKind,
  { id, title, shootingDate }: NewsSortie,
  /** Who caused it, where that matters. */
  by?: string,
): ToldNews => ({
  words: newsWords((language) => ({
    title: wordIn(language, titleOf[kind]),
    body: [
      by,
      title,
      kind === "sortie_scheduled" && shootingDate !== null
        ? formatShootDate(shootingDate, language)
        : undefined,
    ]
      .filter(Boolean)
      .join(" · "),
  })),
  path: `/sorties/${String(id)}`,
  key: `${subjects[kind]}/${String(id)}`,
  replaces: true,
});

/** Tells people, by their ids here. Nothing waits for it, nor fails with it. */
export class Teller extends Context.Service<
  Teller,
  (userIds: readonly string[], news: ToldNews) => Effect.Effect<void>
>()("@shikanime-studio/sorties/Teller") {}
