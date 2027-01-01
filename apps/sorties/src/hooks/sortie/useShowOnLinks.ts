import type {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import type { NoWindow } from "@shikanime-studio/foundation/access/permission";
import type { PageFull } from "@shikanime-studio/links-sdk/contract";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { LinksSilent } from "../../lib/studio/contract";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { Task } from "@shikanime-studio/foundation/task";
import { useTask } from "@shikanime-studio/foundation/use-task";
import { Match } from "effect";
import { getOrElse, isSuccess } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { isOnLinksAtom, showingOnLinks } from "../../lib/studio/studio";

type Failure =
  | AccountsAway
  | AppAway
  | LinksSilent
  | NotAllowed
  | NoWindow
  | PageFull;

/** Whether their page of links shows a sortie, and the way to put it there. */
export function useShowOnLinks(token: string) {
  const t = useWords();
  const toast = useToast();
  const known = useAtomValue(isOnLinksAtom(token));
  const readAgain = useAtomRefresh(isOnLinksAtom(token));
  const { run, task } = useTask({
    onFailed: (why) => toast({ body: why, type: "error" }),
  });
  const refusal = Match.typeTags<Failure, string>()({
    AccountsAway: () => t("failed.accountsAway"),
    AppAway: () => t("links.silent"),
    LinksSilent: () => t("links.silent"),
    NotAllowed: () => t("links.notAllowed"),
    NoWindow: () => t("links.noWindow"),
    PageFull: ({ most }) => t("links.full", { most }),
  });
  return {
    isShown: Task.$is("Done")(task) || getOrElse(known, () => false),
    isWaiting: Task.$is("Running")(task),
    show: async () => {
      const isAllowed = isSuccess(known);
      await run(showingOnLinks(token, { isAllowed }), refusal);
      // They may have allowed it, whatever came after.
      readAgain();
    },
  };
}
