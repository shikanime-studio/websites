import type { RefObject } from "react";
import { pageOf } from "@shikanime-studio/design/router";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { pageAt } from "../lib/pages";

/** What the browser does by itself: a new tab, a window, a file to keep. */
const isForBrowser = (event: MouseEvent) =>
  event.defaultPrevented ||
  event.button !== 0 ||
  event.altKey ||
  event.ctrlKey ||
  event.metaKey ||
  event.shiftKey;

/** Opens the pages that a written text links to without loading the site again. */
export function useProseLinks(textRef: RefObject<HTMLElement | null>): void {
  const router = useRouter();
  useEffect(() => {
    const text = textRef.current;
    const follow = (event: MouseEvent) => {
      if (isForBrowser(event) || !(event.target instanceof Element)) return;
      const href = event.target.closest("a")?.getAttribute("href");
      const page = pageOf(href ?? "");
      if (!page || !pageAt(page.pathname)) return;
      event.preventDefault();
      void router.navigate({ to: page.pathname, hash: page.hash });
    };
    text?.addEventListener("click", follow);
    return () => text?.removeEventListener("click", follow);
  }, [router, textRef]);
}
