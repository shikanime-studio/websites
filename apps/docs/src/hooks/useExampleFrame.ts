import type { Frame } from "../lib/reference/blocks";
import { useEffect, useRef } from "react";

/** Makes a frame as high as the example in it, in the theme of the page. */
export function useExampleFrame(size: Frame) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    let sizes: ResizeObserver | undefined;
    const fit = () => {
      const stage = frame.contentDocument?.querySelector("[data-stage]");
      if (!stage || size === "phone") return;
      sizes?.disconnect();
      sizes = new ResizeObserver(() => {
        const { height } = stage.getBoundingClientRect();
        frame.style.height = `${String(Math.ceil(height))}px`;
      });
      sizes.observe(stage);
    };
    frame.addEventListener("load", fit);
    if (frame.contentDocument?.readyState === "complete") fit();
    const theme = new MutationObserver(() => {
      frame.contentWindow?.location.reload();
    });
    theme.observe(document.documentElement, {
      attributeFilter: ["data-theme"],
    });
    return () => {
      frame.removeEventListener("load", fit);
      theme.disconnect();
      sizes?.disconnect();
    };
  }, [size]);
  return frameRef;
}
