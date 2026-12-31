import type { NewsItem } from "@shikanime-studio/accounts-sdk/news";
import type { SiteName } from "@shikanime-studio/sdk/site";
import type { MouseEvent } from "react";
import type { NewsPlace } from "../../news/use-news-place";
import { useToast } from "@astryxdesign/core/Toast";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Exit } from "effect";
import { useState } from "react";
import { useNews } from "../../news/news-atoms";
import { SendChanges } from "../changes/SendChanges";
import { NewsList } from "./NewsList";
import { NewsMissing } from "./NewsMissing";
import { NewsPopover } from "./NewsPopover";

/** Opens the link here, rather than in another tab or window. */
const isPlain = (click: MouseEvent) =>
  !(click.metaKey || click.ctrlKey || click.shiftKey || click.altKey);

const isNew = ({ state }: NewsItem) => state === "new";

/** Marks news as read, and says so when that could not be kept. */
function useMarkRead({ perform }: Pick<ReturnType<typeof useNews>, "perform">) {
  const words = useStudioWords();
  const toast = useToast();
  return async (items: readonly NewsItem[]) => {
    const ids = items.filter(isNew).map(({ id }) => id);
    if (ids.length === 0) return;
    const exit = await perform({ _tag: "readNews", ids });
    if (Exit.isFailure(exit))
      toast({ body: words.newsNotSaved, type: "error" });
  };
}

function ReadAll({ onRead }: { onRead: () => void }) {
  const words = useStudioWords();
  return (
    <button className="studio-news__all" onClick={onRead} type="button">
      {words.newsReadAll}
    </button>
  );
}

/** Follows a link of the news, which is read from then on. */
function useOpen(
  app: SiteName,
  { readBeforeLeaving, ...news }: ReturnType<typeof useNews>,
  onFollow: () => void,
) {
  const markRead = useMarkRead(news);
  return (item: NewsItem, click: MouseEvent<HTMLAnchorElement>) => {
    if (item.app !== app && isNew(item) && isPlain(click)) {
      click.preventDefault();
      const { href } = click.currentTarget;
      void readBeforeLeaving(item.id).then(() => {
        window.location.assign(href);
      });
    }
    void markRead([item]);
    onFollow();
  };
}

interface NewsMenuProps {
  accountsSite: string;
  app: SiteName;
  email: string;
  place: NewsPlace;
  signInPage: string | null | undefined;
}

/** The bell, and the list that it opens. */
export function NewsMenu({
  accountsSite,
  app,
  email,
  place,
  signInPage,
}: NewsMenuProps) {
  const words = useStudioWords();
  const studioNews = useNews(accountsSite);
  const { news, isFailed, outbox, refresh } = studioNews;
  const markRead = useMarkRead(studioNews);
  const open = useOpen(app, studioNews, () =>
    place.listRef.current?.hidePopover(),
  );
  const [now, setNow] = useState(() => Date.now());
  const unread = news?.items.filter(isNew) ?? [];
  // The browser can be signed in to Accounts as someone else.
  const other = news && news.email !== email ? news.email : null;

  return (
    <>
      <SendChanges nameOf={() => words.news} outbox={outbox} />
      <NewsPopover
        onOpen={() => {
          setNow(Date.now());
          refresh();
        }}
        place={place}
        top={{
          under: other !== null && <p className="studio-news__body">{other}</p>,
          action: unread.length > 0 && (
            <ReadAll onRead={() => void markRead(unread)} />
          ),
        }}
        unread={unread.length}
      >
        {news ? (
          <NewsList app={app} items={news.items} now={now} onOpen={open} />
        ) : (
          <NewsMissing
            signInPage={signInPage}
            state={isFailed ? "failed" : "reading"}
          />
        )}
      </NewsPopover>
    </>
  );
}
