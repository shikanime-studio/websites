import type { SiteName } from "@shikanime-studio/sdk/site";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { RefObject } from "react";
import type { StudioSession } from "../../auth/studio-session";
import { RegistryContext } from "@effect/atom-react";
import {
  oneTapPage,
  readOneTapMessage,
} from "@shikanime-studio/accounts-sdk/one-tap";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { useRouter } from "@tanstack/react-router";
import { Effect } from "effect";
import { use, useEffect, useEffectEvent, useRef, useState } from "react";
import { useDoors, useSession, useStudioUser } from "../../auth/use-session";
import { openQuietly } from "../../quiet-page";

/** Set once someone was signed in, for as long as the tab is open. */
const wasInKey = "studio-was-signed-in";

export interface OneTap {
  accountsSite: string;
  app: SiteName;
  /** Reads again what else depends on who is there: state outside loaders. */
  onSignedIn?: (registry: AtomRegistry) => unknown;
}

/** Whether to offer it: who has just signed out is not asked to come back. */
function useOffer() {
  const user = useStudioUser();
  const [isOver, setIsOver] = useState(
    () =>
      typeof window !== "undefined" &&
      window.sessionStorage.getItem(wasInKey) !== null,
  );
  useEffect(() => {
    if (user) window.sessionStorage.setItem(wasInKey, "true");
  }, [user]);
  return {
    isOffered: user === null && !isOver,
    end: () => {
      setIsOver(true);
    },
  };
}

/** Signs in to the app who Accounts knows, and tells whether it worked. */
const enterQuietly = ({ quietSignIn, isSignedIn }: StudioSession) =>
  quietSignIn.pipe(
    Effect.flatMap(openQuietly),
    Effect.flatMap(() => Effect.tryPromise(isSignedIn)),
    Effect.orElseSucceed(() => false),
  );

/** What follows once they agreed in the prompt. */
function useEntering({ app, onSignedIn }: Pick<OneTap, "app" | "onSignedIn">) {
  const session = useSession();
  const { signIn } = useDoors();
  const registry = use(RegistryContext);
  const router = useRouter();
  return async () => {
    // In Accounts itself, the prompt is all it takes.
    const isIn =
      app === "accounts" || (await Effect.runPromise(enterQuietly(session)));
    // Accounts has something to ask, on a page of its own.
    if (!isIn) {
      await signIn();
      return;
    }
    registry.refresh(session.userAtom);
    onSignedIn?.(registry);
    await router.invalidate();
  };
}

/** Listens to the prompt in the frame, and gives the height it asks for. */
function usePrompt(
  frameRef: RefObject<HTMLIFrameElement | null>,
  {
    accountsSite,
    isOffered,
    onAgreed,
  }: { accountsSite: string; isOffered: boolean; onAgreed: () => void },
) {
  const [height, setHeight] = useState(0);
  const hear = useEffectEvent((event: MessageEvent) => {
    const isFromPrompt =
      event.origin === new URL(accountsSite).origin &&
      event.source === frameRef.current?.contentWindow;
    const message = isFromPrompt ? readOneTapMessage(event.data) : null;
    if (message === null) return;
    if ("height" in message) setHeight(message.height);
    else onAgreed();
  });
  useEffect(() => {
    if (!isOffered) return;
    const listen = (event: MessageEvent) => {
      hear(event);
    };
    window.addEventListener("message", listen);
    return () => {
      window.removeEventListener("message", listen);
    };
  }, [isOffered]);
  return height;
}

/**
 * Lets who is signed out in with one tap, without leaving the page. What is in
 * it comes from Accounts, which knows them or asks Google: an app never sees
 * who it could be before they agree.
 */
export function OneTapPrompt({ accountsSite, app, onSignedIn }: OneTap) {
  const words = useStudioWords();
  const language = useLanguage();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const { isOffered, end } = useOffer();
  const enter = useEntering({ app, ...(onSignedIn && { onSignedIn }) });
  const height = usePrompt(frameRef, {
    accountsSite,
    isOffered,
    onAgreed: () => {
      end();
      void enter();
    },
  });

  if (!isOffered) return null;
  return (
    <iframe
      // Another language is another page of Accounts.
      key={language}
      ref={frameRef}
      allow="identity-credentials-get"
      aria-hidden={height === 0}
      className="studio-one-tap"
      src={oneTapPage(accountsSite, app)}
      style={{ blockSize: height }}
      title={words.signIn}
    />
  );
}
