import type { ReactNode, Ref } from "react";
import { BellIcon } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { PanelBubble } from "@shikanime-studio/design/panel-bubble";
import { useRef } from "react";

/** The bell, at one place in every header, and what it opens. */
export function NewsPopover({
  children,
  onOpen,
  ref,
  top,
  unread = 0,
}: {
  children: ReactNode;
  onOpen?: () => void;
  ref?: Ref<HTMLDivElement>;
  /** Next to the title: whose they are, and the way to read them all. */
  top?: { under?: ReactNode; action?: ReactNode };
  /** How many are new, which lights the bell. */
  unread?: number;
}) {
  const words = useStudioWords();
  const keyRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        aria-label={
          unread > 0 ? `${words.news}: ${String(unread)}` : words.news
        }
        className="studio-news__key"
        popoverTarget="studio-news"
        ref={keyRef}
        type="button"
      >
        <BellIcon />
        {unread > 0 && <span className="studio-led" />}
      </button>
      <div
        aria-label={words.news}
        className="studio-news"
        id="studio-news"
        onToggle={({ newState }) => {
          if (newState === "open") onOpen?.();
        }}
        popover="auto"
        ref={ref}
        role="dialog"
      >
        <header className="studio-news__top">
          <div>
            <h2 className="studio-news__title">{words.news}</h2>
            {top?.under}
          </div>
          {top?.action}
        </header>
        {children}
      </div>
      <PanelBubble keyRef={keyRef} label={words.news} />
    </>
  );
}
