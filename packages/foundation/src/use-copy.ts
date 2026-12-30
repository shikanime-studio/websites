import * as Clipboard from "@effect/platform-browser/Clipboard";
import { Effect } from "effect";
import { useEffect, useRef, useState } from "react";

/** How the last copy went, for as long as the page should say so. */
export type CopyState = "rest" | "copied" | "refused";

const SaidFor = "2 seconds";

/** How copying went, now and once it no longer needs to be said. */
export const copying = (text: string, tell: (state: CopyState) => void) =>
  Clipboard.Clipboard.use((clipboard) => clipboard.writeString(text)).pipe(
    Effect.as<CopyState>("copied"),
    Effect.catchTag("ClipboardError", (error) =>
      Effect.as(Effect.logWarning("Not copied", error), "refused" as const),
    ),
    Effect.tap((state) => Effect.sync(() => tell(state))),
    Effect.andThen(Effect.sleep(SaidFor)),
    Effect.andThen(Effect.sync(() => tell("rest"))),
  );

/** Copies a text, and tells for a while whether it is on the clipboard. */
export function useCopy() {
  const [state, setState] = useState<CopyState>("rest");
  const lastRef = useRef<() => void>(undefined);
  useEffect(() => () => lastRef.current?.(), []);
  return {
    state,
    // At once, as a browser only allows it to who has just clicked.
    copy: (text: string): void => {
      lastRef.current?.();
      lastRef.current = Effect.runCallback(
        Effect.provide(copying(text, setState), Clipboard.layer),
      );
    },
  };
}
