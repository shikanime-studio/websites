import type { RefObject } from "react";
import { useEffect } from "react";
import { drawDiagram } from "../lib/diagrams";

const night = "(prefers-color-scheme: dark)";

/**
 * Draws the diagrams of a written text, and again when its colors change.
 * Without scripts a diagram is still there to read, as its text.
 */
export function useDiagrams(textRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const diagrams = Array.from(
      textRef.current?.querySelectorAll<HTMLElement>(
        "pre:has(> .language-mermaid)",
      ) ?? [],
      (block) => {
        const frame = document.createElement("div");
        frame.className = "diagram";
        return { block, frame, text: block.textContent };
      },
    );
    if (diagrams.length === 0) return undefined;
    let isOpen = true;
    const draw = () => {
      for (const { block, frame, text } of diagrams) {
        void drawDiagram(text, frame).then(() => {
          if (isOpen) block.replaceWith(frame);
        });
      }
    };
    draw();
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, {
      attributeFilter: ["data-theme"],
    });
    const scheme = matchMedia(night);
    scheme.addEventListener("change", draw);
    return () => {
      isOpen = false;
      theme.disconnect();
      scheme.removeEventListener("change", draw);
      for (const { block, frame } of diagrams) frame.replaceWith(block);
    };
  }, [textRef]);
}
