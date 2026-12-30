import type { MouseEvent } from "react";
import type { NewsItem } from "../../news/news";
import type { SiteName } from "../../site";
import { useToast } from "@astryxdesign/core/Toast";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { BellIcon } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Exit } from "effect";
import { useRef, useState } from "react";
import { useNews } from "../../news/news-atoms";
import { SendChanges } from "../changes/SendChanges";
import { NewsList } from "./NewsList";
import { NewsMissing } from "./NewsMissing";

/** Opens the link here, rather than in another tab or window. */
const isPlain = (click: MouseEvent) =>
  !(click.metaKey || click.ctrlKey || click.shiftKey || click.altKey);

/** The bell, and the list that it opens. */
export function NewsMenu({
  accountsSite,
  app,
  email,
}: {
  accountsSite: string;
  app: SiteName;
  email: string;
}) {
  const words = useStudioWords();
  const { news, isFailed, outbox, perform, readBeforeLeaving, refresh } =
    useNews(accountsSite);
  const toast = useToast();
  const keyRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => Date.now());

  const unread = news?.items.filter(({ state }) => state === "new") ?? [];
  const markRead = async (items: readonly NewsItem[]) => {
    const ids = items
      .filter(({ state }) => state === "new")
      .map(({ id }) => id);
    if (ids.length === 0) return;
    const exit = await perform({ _tag: "readNews", ids });
    if (Exit.isFailure(exit))
      toast({ body: words.newsNotSaved, type: "error" });
  };

  return (
    <>
      <SendChanges nameOf={() => words.news} outbox={outbox} />
      <button
        aria-label={
          unread.length > 0
            ? `${words.news}: ${String(unread.length)}`
            : words.news
        }
        className="studio-news__key"
        popoverTarget="studio-news"
        ref={keyRef}
        type="button"
      >
        <BellIcon />
        {unread.length > 0 && <span className="studio-led" />}
      </button>
      <div
        aria-label={words.news}
        className="studio-news"
        id="studio-news"
        onToggle={({ newState }) => {
          if (newState !== "open") return;
          setNow(Date.now());
          refresh();
        }}
        popover="auto"
        ref={listRef}
        role="dialog"
      >
        <header className="studio-news__top">
          <div>
            <h2 className="studio-news__title">{words.news}</h2>
            {/* The browser can be signed in to Accounts as someone else. */}
            {news && news.email !== email && (
              <p className="studio-news__body">{news.email}</p>
            )}
          </div>
          {unread.length > 0 && (
            <button
              className="studio-news__all"
              onClick={() => void markRead(unread)}
              type="button"
            >
              {words.newsReadAll}
            </button>
          )}
        </header>
        {news ? (
          <NewsList
            app={app}
            items={news.items}
            now={now}
            onOpen={(item, click) => {
              if (item.app !== app && item.state === "new" && isPlain(click)) {
                click.preventDefault();
                const { href } = click.currentTarget;
                void readBeforeLeaving(item.id).then(() => {
                  window.location.assign(href);
                });
              }
              void markRead([item]);
              listRef.current?.hidePopover();
            }}
          />
        ) : (
          <NewsMissing isFailed={isFailed} />
        )}
      </div>
      <Tooltip anchorRef={keyRef} content={words.news} />
    </>
  );
}
