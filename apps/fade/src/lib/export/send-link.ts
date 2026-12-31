import type { FnContext } from "effect/reactivity/Atom";
import { handOver } from "@shikanime-studio/foundation/handover";
import { Effect } from "effect";
import { TRANSFERT_SITE } from "../config";
import { editsRuntime } from "../edits/edit-session";
import { showingProgress } from "./export-atoms";
import { filesToSend } from "./files-to-send";

interface Sending {
  readonly title: string;
  /** The path of the page that they are on. */
  readonly back: string;
}

/**
 * Draws the chosen photos and hands them over to Transfert. Answers with the
 * address where the person sends them, or with null when there are none.
 */
export const sendLinkAtom = editsRuntime.fn(
  Effect.fnUntraced(function* (
    { title, back }: Sending,
    { registry }: FnContext,
  ) {
    const files = yield* filesToSend(registry);
    if (files.length === 0) return null;
    const { url } = yield* showingProgress(registry, (show) =>
      handOver(
        { site: TRANSFERT_SITE, app: "fade", files, title, back },
        ({ done, total: of }) => show({ at: done + 1, of }),
      ),
    );
    return url;
  }),
);
