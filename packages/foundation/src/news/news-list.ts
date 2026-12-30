import type { NewsItem } from "@shikanime-studio/accounts-sdk/news";
import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { SiteName } from "@shikanime-studio/sdk/site";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { siteOf } from "@shikanime-studio/sdk/site";

const day = (at: number) => new Date(at).toDateString();

/** What was told today, in the reader's own time, and what came before. */
export const byDay = (items: readonly NewsItem[], now: number) => ({
  today: items.filter(({ toldAt }) => day(toldAt) === day(now)),
  earlier: items.filter(({ toldAt }) => day(toldAt) !== day(now)),
});

/** The hour of something told today, or the day of something older. */
export const timeOf = (
  toldAt: number,
  now: number,
  language: Language,
): string =>
  new Intl.DateTimeFormat(
    formattingTag[language],
    day(toldAt) === day(now)
      ? { hour: "2-digit", minute: "2-digit" }
      : { day: "numeric", month: "short" },
  ).format(toldAt);

/** The page it is about: a path when that is in the app that shows it. */
export const pageOfNews = (
  { app, path }: Pick<NewsItem, "app" | "path">,
  shownIn: SiteName,
): string => (app === shownIn ? path : `${siteOf(app)}${path}`);
