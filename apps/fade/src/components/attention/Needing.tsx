import type { OffReason } from "@shikanime-studio/design";
import type { MessageKey } from "../../i18n/messages";
import type { Need } from "../../lib/compatibility/compatibility-atoms";
import { useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useConnection } from "@shikanime-studio/foundation/attention/connection";
import { needing } from "@shikanime-studio/foundation/attention/needing";
import { useWords } from "../../i18n/messages";
import { lackAtom } from "../../lib/compatibility/compatibility-atoms";

/** Why this browser can't do it, with what helps. */
const useFeature = (need: Need, what: MessageKey): OffReason | undefined => {
  const t = useWords();
  const words = useStudioWords();
  const advice = useAtomValue(lackAtom(need));
  return advice === null
    ? undefined
    : { label: words.unsupported, what: t(what), help: t(advice) };
};

/**
 * Greys what can't be used in this browser, and says why. A tool names the
 * feature that it can't do without.
 */
export const Needing = needing({
  connection: useConnection,
  edits: function useEdits() {
    return useFeature("edits", "compat.edits.broken");
  },
  folders: function useFolders() {
    return useFeature("folders", "add.noFolders");
  },
});
