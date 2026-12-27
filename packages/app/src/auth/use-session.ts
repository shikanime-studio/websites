import type { StudioUser } from "./session";
import type { SessionFailure, StudioSession } from "./studio-session";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Effect } from "effect";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { createContext, use, useSyncExternalStore } from "react";
import { refusalOf } from "../auth-words";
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
  const toast = useToast();
  const attempt = async (
    step: Effect.Effect<void, SessionFailure>,
    own: string,
  ) => {
    const failure = await Effect.runPromise(
      Effect.match(step, {
        onFailure: ({ answer }) => (answer ? refusalOf(answer, own) : own),
        onSuccess: () => null,
      }),
    );
    if (failure !== null) toast({ body: failure, type: "error" });
  };
  return {
    signIn: (returnTo?: string) =>
      attempt(
        session.signIn(returnTo ?? returnPath(window.location.pathname)),
        words.signInFailed,
      ),
    signOut: () => attempt(session.signOut, words.signOutFailed),
  };
}

/** The way out, for a page that has a button of its own for it. */
export const useSignOut = () => useDoors().signOut;
