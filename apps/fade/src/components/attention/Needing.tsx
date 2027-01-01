import type { OffReason } from "@shikanime-studio/design";
import type { Lack } from "@shikanime-studio/foundation/attention/lack";
import type { MessageKey } from "../../i18n/messages";
import type { Need } from "../../lib/compatibility/compatibility-atoms";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { needing } from "@shikanime-studio/foundation/attention/needing";
import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { accountAtom } from "../../lib/ask/accounts";
import { answererAtom } from "../../lib/ask/ask-model";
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

/** Until there is a model, and then the settings are where to get one. */
const useNoModel = (isMissing: boolean, help: MessageKey): Lack => {
  const t = useWords();
  const search = useWorkspaceSearch();
  const href = sectionAddress("/settings", search, "ai");
  return isMissing
    ? {
        kind: "toSetUp",
        label: t("ask.notSetUp"),
        what: t("ask.noModel"),
        help: t(help),
        link: { href, label: t("ask.setUp") },
      }
    : undefined;
};

/**
 * Greys what can't be used in this browser, and says why. A tool names the
 * feature that it can't do without.
 */
export const Needing = needing({
  edits: function useEdits() {
    return useFeature("edits", "compat.edits.broken");
  },
  folders: function useFolders() {
    return useFeature("folders", "add.noFolders");
  },
  /** What answers, in this browser or at a provider. */
  model: function useModel() {
    const answerer = useAtomValue(answererAtom(useLanguage()));
    const canGet = answerer._tag === "None" && answerer.canGet;
    const lack = useNoModel(
      answerer._tag === "None",
      canGet ? "ask.toSetUp" : "ask.toSignIn",
    );
    return answerer._tag === "Waiting" ? "unknown" : lack;
  },
  /** What makes pictures, which only this provider does. */
  painter: function usePainter() {
    return useNoModel(
      useAtomValue(accountAtom("openrouter")) === null,
      "fill.signIn",
    );
  },
});
