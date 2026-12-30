import type { LightboxMedia } from "@astryxdesign/core/Lightbox";
import type { MouseEvent } from "react";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Lightbox } from "@astryxdesign/core/Lightbox";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import { Option } from "effect";
import { useEffect, useRef, useState } from "react";
import { GuideAddress } from "../../guide/guide";

/** With one of these, a link opens as the browser would have it. */
const isPlain = (event: MouseEvent) =>
  event.button === 0 &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

interface GuideTextProps {
  /** Null when there is no such page. */
  html: string | null;
  spot: Spot.Spot;
  onOpen: (spot: Spot.Spot) => void;
  /** Whether it is in a panel, with little room. */
  isBeside?: boolean;
}

/** A page of the guide, from the heading that was asked for. */
export function GuideText({ html, spot, onOpen, isBeside }: GuideTextProps) {
  const words = useStudioWords();
  const textRef = useRef<HTMLElement>(null);
  const [picture, setPicture] = useState<LightboxMedia>();

  useEffect(() => {
    const { part } = spot;
    const heading = part
      ? textRef.current?.querySelector(`#${CSS.escape(part)}`)
      : null;
    (heading ?? textRef.current)?.scrollIntoView({ block: "start" });
  }, [spot, html]);

  const follow = (event: MouseEvent) => {
    const { target } = event;
    const link = target instanceof Element ? target.closest("a") : null;
    if (!link || !isPlain(event)) return;
    const shown = link.querySelector("img");
    const written = link.getAttribute("href") ?? "";
    const next = written.startsWith("#")
      ? { path: spot.path, part: decodeURIComponent(written.slice(1)) }
      : Option.getOrUndefined(
          Spot.fromAddress(GuideAddress, new URL(link.href)),
        );
    if (!shown && !next) return;
    event.preventDefault();
    if (shown) setPicture({ src: link.href, alt: shown.alt });
    else if (next) onOpen(next);
  };

  if (html === null) return <EmptyState title={words.guideNone} isCompact />;
  return (
    <>
      {/* The links in it are what is pressed, by mouse and by keyboard. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
      <article
        ref={textRef}
        className={isBeside ? "prose prose--beside" : "prose scroll-mt-40"}
        lang="en"
        onClick={follow}
        // Written by us, and made into HTML when Fade is built.
        // eslint-disable-next-line react-dom/no-dangerously-set-innerhtml
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {picture && (
        <Lightbox
          hasZoom
          isOpen
          media={picture}
          onOpenChange={() => setPicture(undefined)}
        />
      )}
    </>
  );
}
