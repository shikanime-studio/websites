import type { Markdown } from "@shikanime-studio/markdown";
import { useEffect, useState } from "react";

/** How far from the top of the window a part counts as begun. */
const Begun = 160;

const topOf = (id: string) =>
  document.getElementById(id)?.getBoundingClientRect().top;

/** The one in the address, when the page ends before it can reach the top. */
function chosen(ids: readonly string[]): string | undefined {
  const { clientHeight, scrollHeight, scrollTop } = document.documentElement;
  if (scrollTop + clientHeight < scrollHeight - 1) return undefined;
  const id = ids.find(
    (each) => `#${encodeURIComponent(each)}` === location.hash,
  );
  const top = id === undefined ? undefined : topOf(id);
  return top !== undefined && top >= 0 ? id : undefined;
}

/** The id of the part that one reads. */
export function usePartOnShow(
  parts: readonly Markdown.Heading[],
): string | undefined {
  const [onShow, setOnShow] = useState<string>();
  useEffect(() => {
    const ids = parts.map(({ id }) => id);
    const light = () => {
      const begun = ids.filter((id) => (topOf(id) ?? Infinity) < Begun);
      setOnShow(chosen(ids) ?? begun.at(-1));
    };
    light();
    document.addEventListener("scroll", light, { passive: true });
    window.addEventListener("hashchange", light);
    return () => {
      document.removeEventListener("scroll", light);
      window.removeEventListener("hashchange", light);
    };
  }, [parts]);
  return onShow;
}
