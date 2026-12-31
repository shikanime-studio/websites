import type { NewsItem } from "@shikanime-studio/accounts-sdk/news";
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { MouseEvent } from "react";
import { StudioLeaving } from "@shikanime-studio/design";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { byDay, pageOfNews, timeOf } from "../../news/news-list";

export function NewsList({
  app,
  items,
  now,
  onOpen,
}: {
  app: SiteName;
  items: readonly NewsItem[];
  now: number;
  onOpen: (item: NewsItem, click: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const words = useStudioWords();
  const language = useLanguage();
  const { today, earlier } = byDay(items, now);

  if (items.length === 0) {
    return <p className="studio-news__empty">{words.newsEmpty}</p>;
  }
  return [
    { label: words.newsToday, told: today },
    { label: words.newsEarlier, told: earlier },
  ].map(
    ({ label, told }) =>
      told.length > 0 && (
        <section aria-label={label} key={label}>
          <h3 className="studio-label studio-news__day">{label}</h3>
          <ul className="studio-news__list">
            {told.map((item) => (
              <li key={item.id}>
                <RouterLink
                  className="studio-news__item"
                  data-unread={item.state === "new" || undefined}
                  href={pageOfNews(item, app)}
                  onClick={(click) => {
                    onOpen(item, click);
                  }}
                >
                  <span className="studio-news__name">
                    {item.words[language].title}
                    {item.state === "new" && (
                      <span className="sr-only"> ({words.newsUnread})</span>
                    )}
                  </span>
                  <time
                    className="studio-news__time"
                    dateTime={new Date(item.toldAt).toISOString()}
                  >
                    {timeOf(item.toldAt, now, language)}
                  </time>
                  <span className="studio-news__body">
                    {item.words[language].body}
                  </span>
                  <span className="studio-label studio-news__app">
                    {item.app}
                    <StudioLeaving to={pageOfNews(item, app)} />
                  </span>
                </RouterLink>
              </li>
            ))}
          </ul>
        </section>
      ),
  );
}
