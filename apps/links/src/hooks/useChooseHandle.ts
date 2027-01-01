import type {
  HandleTaken,
  SomeoneElse,
} from "@shikanime-studio/accounts-sdk/own-handle";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import { useAtomRefresh } from "@effect/atom-react";
import { chooseHandle } from "@shikanime-studio/accounts-sdk/own-handle";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useTask } from "@shikanime-studio/foundation/use-task";
import { Effect, Match } from "effect";
import { useWords } from "../i18n/messages";
import { ACCOUNTS_SITE } from "../lib/config";
import { ownPageAtom } from "../rpc/client";

/** Gives who is signed in a handle, and says why when that did not work. */
export function useChooseHandle() {
  const t = useWords();
  const email = useStudioUser()?.email ?? "";
  const readAgain = useAtomRefresh(ownPageAtom);
  const { forget, run, task } = useTask();
  const refusal = Match.typeTags<AppAway | HandleTaken | SomeoneElse, string>()(
    {
      AppAway: () => t("handle.away"),
      HandleTaken: () => t("handle.taken"),
      SomeoneElse: ({ email: other }) => t("handle.someoneElse", { other }),
    },
  );
  const choose = (handle: string) =>
    run(
      Effect.tap(
        chooseHandle({ handle, email }, { accountsSite: ACCOUNTS_SITE }),
        () => Effect.sync(readAgain),
      ),
      refusal,
    );
  return { choose, forget, task };
}
