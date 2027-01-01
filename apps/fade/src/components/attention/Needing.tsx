import type { OffReason } from "@shikanime-studio/design";
import type { Lack } from "@shikanime-studio/foundation/attention/lack";
import type { MessageKey } from "../../i18n/messages";
import type { Answerer } from "../../lib/ask/answerer";
import type { Need } from "../../lib/compatibility/compatibility-atoms";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { needing } from "@shikanime-studio/foundation/attention/needing";
import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { accountAtom } from "../../lib/ask/accounts";
import { answererAtom, answeringIdsAtom } from "../../lib/ask/ask-model";
import { assistants } from "../../lib/ask/makers";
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

/** The settings are where to get a model, or another one. */
const useToSetUp = (why: Omit<OffReason, "link"> | null): Lack => {
  const t = useWords();
  const search = useWorkspaceSearch();
  const href = sectionAddress("/settings", search, "ai");
  const link = { href, label: t("ask.setUp") };
  return why ? { ...why, link } : undefined;
};

const useNoModel = (isMissing: boolean, help: MessageKey): Lack => {
  const t = useWords();
  return useToSetUp(
    isMissing
      ? { label: t("ask.notSetUp"), what: t("ask.noModel"), help: t(help) }
      : null,
  );
};

/** The assistant of the computer that was chosen, while it isn't there. */
const useNotRunning = (answerer: Answerer): Lack => {
  const t = useWords();
  const whyNot = () => {
    if (answerer._tag !== "Assistant" || answerer.state === "ready")
      return null;
    const assistant = assistants[answerer.assistant].name;
    const [label, help] =
      answerer.state === "missing"
        ? (["ask.companion.missing", "ask.companion.toInstall"] as const)
        : (["ask.companion.notConnected", "ask.companion.toStart"] as const);
    return {
      label: t(label),
      what: t("ask.companion.cantAnswer", { assistant }),
      help: t(help, { assistant }),
    };
  };
  return useToSetUp(whyNot());
};

/**
 * Greys what can't be used in this browser, and says why. A tool names the
 * feature that it can't do without.
 */
export const Needing = needing({
  edits: function useEdits() {
    return useFeature("edits", "compat.edits.broken");
  },
  copies: function useCopies() {
    return useFeature("copies", "compat.copies.broken");
  },
  projects: function useProjects() {
    return useFeature("projects", "compat.projects.broken");
  },
  folders: function useFolders() {
    return useFeature("folders", "add.noFolders");
  },
  watching: function useWatching() {
    return useFeature("watching", "watch.cant");
  },
  /** What answers, in this browser or at a provider. */
  model: function useModel() {
    const answerer = useAtomValue(answererAtom(useLanguage()));
    const isAllOff = useAtomValue(answeringIdsAtom).length === 0;
    const canGet = answerer._tag === "None" && answerer.canGet;
    const lack = useNoModel(
      answerer._tag === "None",
      isAllOff ? "ask.allOff" : canGet ? "ask.toSetUp" : "ask.toSignIn",
    );
    const away = useNotRunning(answerer);
    return answerer._tag === "Waiting" ? "unknown" : (lack ?? away);
  },
  /** What makes pictures, which only this provider does. */
  painter: function usePainter() {
    return useNoModel(
      useAtomValue(accountAtom("openrouter")) === null,
      "fill.signIn",
    );
  },
});
