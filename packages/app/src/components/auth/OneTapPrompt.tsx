import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { CSSProperties } from "react";
import type { SiteName } from "../../site";
import { RegistryContext } from "@effect/atom-react";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { useRouter } from "@tanstack/react-router";
import { Effect } from "effect";
import { use, useEffect, useEffectEvent, useRef, useState } from "react";
import { useDoors, useSession, useStudioUser } from "../../auth/use-session";
import { oneTapPage, readOneTapMessage } from "../../one-tap";
import { openQuietly } from "../../quiet-page";

/** Set once someone was signed in, for as long as the tab is open. */
const wasInKey = "studio-was-signed-in";

/** Under the header, where Google and the browsers show theirs. */
const place: CSSProperties = {
  position: "fixed",
  insetBlockStart: 72,
  insetInlineEnd: 16,
  zIndex: 1000,
  inlineSize: "min(400px, calc(100vw - 32px))",
  border: 0,
  // It lies over the page, which has the same colors.
  boxShadow: "0 8px 32px rgb(0 0 0 / 0.2)",
};

export interface OneTap {
  accountsSite: string;
  app: SiteName;
  /** Reads again what else depends on who is there: state outside loaders. */
  onSignedIn?: (registry: AtomRegistry) => unknown;
}

/**
 * Lets who is signed out in with one tap, without leaving the page. What is in
 * it comes from Accounts, which knows them or asks Google: an app never sees
 * who it could be before they agree.
 */
export function OneTapPrompt({ accountsSite, app, onSignedIn }: OneTap) {
  const session = useSession();
  const { signIn } = useDoors();
  const user = useStudioUser();
  const registry = use(RegistryContext);
  const router = useRouter();
  const words = useStudioWords();
  const language = useLanguage();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(0);
  // Who has just signed out is not asked to come back.
  const [isOver, setIsOver] = useState(
    () =>
      typeof window !== "undefined" &&
      window.sessionStorage.getItem(wasInKey) !== null,
  );
  const isOffered = user === null && !isOver;

  useEffect(() => {
    if (user) window.sessionStorage.setItem(wasInKey, "true");
  }, [user]);

  const enter = useEffectEvent(async () => {
    setIsOver(true);
    // In Accounts itself, the prompt is all it takes.
    if (app !== "accounts") {
      const isIn = await Effect.runPromise(
        session.quietSignIn.pipe(
          Effect.flatMap(openQuietly),
          Effect.flatMap(() => Effect.tryPromise(session.isSignedIn)),
          Effect.orElseSucceed(() => false),
        ),
      );
      // Accounts has something to ask, on a page of its own.
      if (!isIn) {
        await signIn();
        return;
      }
    }
    registry.refresh(session.userAtom);
    onSignedIn?.(registry);
    await router.invalidate();
  });

  useEffect(() => {
    if (!isOffered) return;
    const { origin } = new URL(accountsSite);
    const listen = (event: MessageEvent) => {
      if (
        event.origin !== origin ||
        event.source !== frameRef.current?.contentWindow
      ) {
        return;
      }
      const message = readOneTapMessage(event.data);
      if (message === null) return;
      if ("height" in message) setHeight(message.height);
      else void enter();
    };
    window.addEventListener("message", listen);
    return () => {
      window.removeEventListener("message", listen);
    };
  }, [accountsSite, isOffered]);

  if (!isOffered) return null;
  return (
    <iframe
      // Another language is another page of Accounts.
      key={language}
      ref={frameRef}
      allow="identity-credentials-get"
      aria-hidden={height === 0}
      src={oneTapPage(accountsSite, app)}
      style={{ ...place, blockSize: height }}
      title={words.signIn}
    />
  );
}
