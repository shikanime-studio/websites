import type { LightboxMedia } from "@astryxdesign/core/Lightbox";
import type { MouseEvent } from "react";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Lightbox } from "@astryxdesign/core/Lightbox";
import { useWrittenPictures } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import { Option } from "effect";
import { useEffect, useRef, useState } from "react";
import { GuideAddress } from "../../guide/address";
import { pressedLink } from "../../guide/press";

interface GuideTextProps {
  /** The language that it is in. */
  language: string;
  /** Null when there is no such page. */
  html: string | null;
  spot: Spot.Spot;
  onOpen: (spot: Spot.Spot) => void;
}

/** Where a link of a page leads: to a picture, or elsewhere in the guide. */
function targetOf(link: HTMLAnchorElement, { path }: Spot.Spot) {
  const shown = link.querySelector("img");
  if (shown) return { picture: { src: link.href, alt: shown.alt } };
  const written = link.getAttribute("href") ?? "";
  const next = written.startsWith("#")
    ? { path, part: decodeURIComponent(written.slice(1)) }
    : Option.getOrUndefined(Spot.fromAddress(GuideAddress, new URL(link.href)));
  return next && { next };
}

/** Shows the text from the heading that was asked for, or from its start. */
function useTextAt({ html, spot }: Pick<GuideTextProps, "html" | "spot">) {
  const textRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const { part } = spot;
    const heading = part
      ? textRef.current?.querySelector(`#${CSS.escape(part)}`)
      : null;
    (heading ?? textRef.current)?.scrollIntoView({ block: "start" });
  }, [spot, html]);
  return textRef;
}

/** A page of the guide, from the heading that was asked for. */
export function GuideText({ html, language, spot, onOpen }: GuideTextProps) {
  const words = useStudioWords();
  const textRef = useTextAt({ html, spot });
  useWrittenPictures(textRef, html);
  const [picture, setPicture] = useState<LightboxMedia>();

  const follow = (event: MouseEvent) => {
    const link = pressedLink(event);
    const target = link && targetOf(link, spot);
    if (!target) return;
    event.preventDefault();
    if (target.picture) setPicture(target.picture);
    else onOpen(target.next);
  };

  if (html === null) return <EmptyState title={words.guideNone} isCompact />;
  return (
    <>
      {/* The links in it are what is pressed, by mouse and by keyboard. */}
      {/* eslint-disable-next-line a11y/press-keys, a11y/press-plain */}
      <article
        ref={textRef}
        className="prose scroll-mt-40"
        lang={language}
        onClick={follow}
        // Written by us, and made into HTML when Fade is built.
        // eslint-disable-next-line react/html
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
