import { useEffect } from "react";

/**
 * Scrolls smoothly from one section to the next, but only once the page is
 * there. While it still loads, each change of its layout can cut a smooth
 * scroll off, which leaves whoever opened the address of a section at the top.
 */
export function useSmoothScroll(): void {
  useEffect(() => {
    const { documentElement } = document;
    const start = () => documentElement.setAttribute("data-smooth", "");
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      documentElement.removeAttribute("data-smooth");
    };
  }, []);
}
