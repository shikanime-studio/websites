import type { LightboxMedia } from "@astryxdesign/core/Lightbox";
import type { MouseEvent } from "react";
import { Lightbox } from "@astryxdesign/core/Lightbox";
import { useWrittenPictures } from "@shikanime-studio/design";
import { pageOf } from "@shikanime-studio/design/router";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { pressedLink } from "../../guide/press";

interface WrittenTextProps {
  /** Written by us, and made into HTML when the app is built. */
  html: string;
  language: string;
}

/** Where a link of the text leads: to a picture, or to a page of the app. */
function targetOf(link: HTMLAnchorElement) {
  const shown = link.querySelector("img");
  if (shown) return { picture: { src: link.href, alt: shown.alt } };
  const { origin, pathname, search, hash } = new URL(link.href);
  const href = `${pathname}${search}${hash}`;
  return origin === window.location.origin && pageOf(href)
    ? { href }
    : undefined;
}

/** A text of the guide. Its links stay in the app, and its pictures open. */
export function WrittenText({ html, language }: WrittenTextProps) {
  const textRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  useWrittenPictures(textRef, html);
  const [picture, setPicture] = useState<LightboxMedia>();

  const follow = (event: MouseEvent) => {
    const link = pressedLink(event);
    const target = link && targetOf(link);
    if (!target) return;
    event.preventDefault();
    if (target.picture) setPicture(target.picture);
    else void navigate({ href: target.href });
  };

  return (
    <>
      {/* The links in it are what is pressed, by mouse and by keyboard. */}
      {/* eslint-disable-next-line a11y/press-keys, a11y/press-plain */}
      <article
        ref={textRef}
        className="prose"
        lang={language}
        onClick={follow}
        // Written by us, and made into HTML when the app is built.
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
