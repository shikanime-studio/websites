import { useToast } from "@astryxdesign/core/Toast";
import * as Clipboard from "@effect/platform-browser/Clipboard";
import { Effect } from "effect";

interface CopyWords {
  readonly copied: string;
  readonly notCopied: string;
}

/** Puts a text on the clipboard, and tells whether it is there. */
export function useCopyText({ copied, notCopied }: CopyWords) {
  const toast = useToast();
  return (text: string): void => {
    Clipboard.Clipboard.use((clipboard) => clipboard.writeString(text)).pipe(
      Effect.tapError((error) => Effect.logWarning("Not copied", error)),
      Effect.match({
        onSuccess: () => toast({ body: copied }),
        onFailure: (_refused) => toast({ body: notCopied, type: "error" }),
      }),
      Effect.provide(Clipboard.layer),
      Effect.runFork,
    );
  };
}
