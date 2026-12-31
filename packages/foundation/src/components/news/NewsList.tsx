import type { NewsItem } from "@shikanime-studio/accounts-sdk/news";
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { MouseEvent } from "react";
import { StudioLeaving } from "@shikanime-studio/design";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { byDay, pageOfNews, timeOf } from "../../news/news-list";

interface NewsListProps {
  app: SiteName;
  items: readonly NewsItem[];
  now: number;
  onOpen: (item: NewsItem, click: MouseEvent<HTMLAnchorElement>) => void;
}

type NewsEntryProps = Omit<NewsListProps, "items"> & { item: NewsItem };

/** One piece of news, which opens the page that it is about. */
function NewsEntry({ app, item, now, onOpen }: NewsEntryProps) {
  const studioWords = useStudioWords();
  const language = useLanguage();
  const { title, body } = item.words[language];
  const isNew = item.state === "new";
  return (
    <RouterLink
      className="studio-news__item"
      data-unread={isNew || undefined}
      href={pageOfNews(item, app)}
      onClick={(click) => {
        onOpen(item, click);
      }}
    >
      <span className="studio-news__name">
        {title}
        {isNew && <span className="sr-only"> ({studioWords.newsUnread})</span>}
      </span>
      <time
        className="studio-news__time"
        dateTime={new Date(item.toldAt).toISOString()}
      >
        {timeOf(item.toldAt, now, language)}
      </time>
      <span className="studio-news__body">{body}</span>
      <span className="studio-label studio-news__app">
        {item.app}
        <StudioLeaving to={pageOfNews(item, app)} />
      </span>
    </RouterLink>
  );
}

function NewsOfDay({
  items,
  label,
  ...entry
}: NewsListProps & { label: string }) {
  if (items.length === 0) return null;
  return (
    <section aria-label={label}>
      <h3 className="studio-label studio-news__day">{label}</h3>
      <ul className="studio-news__list">
        {items.map((item) => (
          <li key={item.id}>
            <NewsEntry item={item} {...entry} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NewsList({ items, ...list }: NewsListProps) {
  const words = useStudioWords();
  const { today, earlier } = byDay(items, list.now);

  if (items.length === 0) {
    return <p className="studio-news__empty">{words.newsEmpty}</p>;
  }
  return (
    <>
      <NewsOfDay items={today} label={words.newsToday} {...list} />
      <NewsOfDay items={earlier} label={words.newsEarlier} {...list} />
    </>
  );
}
