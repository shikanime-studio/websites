import type { RefObject } from "react";
import { useEffect } from "react";

/** How long the key says what it did. */
const Said = 1600;

function copyKey(code: HTMLElement): HTMLButtonElement {
  const key = document.createElement("button");
  key.type = "button";
  key.className = "studio-key code__copy";
  key.textContent = "Copy";
  const text = code.textContent.trimEnd();
  key.addEventListener("click", () => {
    void navigator.clipboard.writeText(text).then(
      () => (key.textContent = "Copied"),
      () => (key.textContent = "Not copied"),
    );
    setTimeout(() => (key.textContent = "Copy"), Said);
  });
  return key;
}

/** Puts a key on every piece of code in a written text, which copies it. */
export function useCopyKeys(textRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const pieces = Array.from(
      textRef.current?.querySelectorAll<HTMLElement>(
        "pre:not(:has(> .language-mermaid))",
      ) ?? [],
      (code) => {
        const frame = document.createElement("div");
        frame.className = "code";
        code.replaceWith(frame);
        frame.append(code, copyKey(code));
        return { code, frame };
      },
    );
    return () => {
      for (const { code, frame } of pieces) frame.replaceWith(code);
    };
  }, [textRef]);
}
