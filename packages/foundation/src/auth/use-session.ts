import type { SignIn } from "@shikanime-studio/design";
import type { StudioUser } from "@shikanime-studio/sdk/session";
import type { SessionFailure, StudioSession } from "./studio-session";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { useIsOnline } from "@shikanime-studio/design";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { capacityIn } from "@shikanime-studio/std/out-of-capacity";
import { Effect } from "effect";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { createContext, use, useSyncExternalStore } from "react";
import { refusalOf } from "../auth-words";
import { capacityWords } from "../capacity-words";
import { returnPath } from "./studio-session";

/** The session of the app around. `StudioRoot` gives it. */
export const SessionContext = createContext<StudioSession | null>(null);

export function useSession(): StudioSession {
  const session = use(SessionContext);
  if (!session) throw new Error("There is no StudioRoot with a session here.");
  return session;
}

const never = () => () => {};

/** Who is signed in, null for no one, `undefined` until it is known. */
export function useStudioUser(): StudioUser | null | undefined {
  const result = useAtomValue(useSession().userAtom);
  // Part of a page may come alive once this is known, and still has to match
  // what the server made of it.
  const isAlive = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return !isAlive || isInitial(result)
    ? undefined
    : getOrElse(result, () => null);
}

/** The ways in and out, which say so when they fail. */
export function useDoors() {
  const session = useSession();
  const words = useStudioWords();
  const language = useLanguage();
  const isOnline = useIsOnline();
  const toast = useToast();
  const away = isOnline ? words.failedNoAnswer : words.failedOffline;
  const attempt = async (
    step: Effect.Effect<void, SessionFailure>,
    own: string,
  ) => {
    const failure = await Effect.runPromise(
      Effect.match(step, {
        onFailure: ({ answer }) => {
          const met = capacityIn(answer, Date.now());
          if (met !== null) return capacityWords(met, language);
          return answer ? refusalOf(answer, own) : away;
        },
        onSuccess: () => null,
      }),
    );
    if (failure !== null) toast({ body: failure, type: "error" });
  };
  return {
    signIn: (returnTo?: string) =>
      attempt(
        session.signIn(returnTo ?? returnPath(window.location)),
        words.signInFailed,
      ),
    signOut: () => attempt(session.signOut, words.signOutFailed),
  };
}

/** Where someone signs in: the page of the app for it, or the usual way. */
export function useWayIn(page: string | null | undefined): SignIn {
  const { signIn } = useDoors();
  return page === undefined ? () => signIn() : page;
}

/** The way out, for a page that has a button of its own for it. */
export const useSignOut = () => useDoors().signOut;
