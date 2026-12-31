import type { OneTapMessage } from "@shikanime-studio/accounts-sdk/one-tap";
import type { SiteName } from "@shikanime-studio/sdk/site";
import {
  oneTapApps,
  writeOneTapMessage,
} from "@shikanime-studio/accounts-sdk/one-tap";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { siteOf } from "@shikanime-studio/sdk/site";
import { createFileRoute } from "@tanstack/react-router";
import { Struct } from "effect";
import { useEffect, useRef, useState } from "react";
import { ContinueCard } from "../components/sign-in/ContinueCard";
import { authClient, GOOGLE_PROMPT_ID } from "../lib/auth-client";
import { PAGE_POLICY } from "../lib/config";
import { isPromptResting, restPrompt } from "../lib/prompt-rest";
import { run } from "../rpc/client";

const apps = Struct.keys(oneTapApps);

/** Nobody else can put the prompt in a page, over something to tap on. */
const parents = import.meta.env.DEV
  ? "http://localhost:*"
  : apps.map((app) => siteOf(app)).join(" ");

/**
 * The prompt that the studio's apps show over their own page. An app does not
 * have to be known to Google, as only this page asks it.
 */
export const Route = createFileRoute("/one-tap")({
  validateSearch: ({ app: asked }): { app?: SiteName } => {
    const app = apps.find((name) => name === asked);
    return app ? { app } : {};
  },
  headers: () => ({
    "content-security-policy": `frame-ancestors ${parents}`,
  }),
  component: OneTapPage,
});

function tell(message: OneTapMessage) {
  // Says only that someone is in, so any page around it may hear.
  window.parent.postMessage(writeOneTapMessage(message), "*");
}

function OneTapPage() {
  const { app } = Route.useSearch();
  const user = useStudioUser();
  const ref = useRef<HTMLDivElement>(null);
  const [isClosed, setIsClosed] = useState(
    () =>
      typeof window !== "undefined" &&
      isPromptResting(window.localStorage, {
        now: Date.now(),
        ...PAGE_POLICY,
      }),
  );

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      tell({ height: Math.ceil(element.getBoundingClientRect().height) });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  const enter = async (name: SiteName) => {
    // Without it, Accounts asks on its own page.
    await run((client) => client("allowApp", { app: name })).catch(
      console.error,
    );
    tell({ isSignedIn: true });
  };

  const isShown = app !== undefined && user !== undefined && !isClosed;

  return (
    <div ref={ref}>
      {!isShown ? null : user ? (
        <ContinueCard
          app={oneTapApps[app]}
          onClose={() => {
            restPrompt(window.localStorage, Date.now());
            setIsClosed(true);
          }}
          onContinue={() => enter(app)}
          user={user}
        />
      ) : (
        <GooglePrompt onSignedIn={() => enter(app)} />
      )}
    </div>
  );
}

/**
 * Google's own prompt, for the browsers that draw it themselves. In the others,
 * Google opens a window that can stay blank on a phone: people sign in there
 * with the button of the app.
 */
function GooglePrompt({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const isAskedRef = useRef(false);
  useEffect(() => {
    if (isAskedRef.current || !("IdentityCredential" in window)) return;
    isAskedRef.current = true;
    authClient
      .oneTap({ cancelOnTapOutside: false }, { onSuccess: () => onSignedIn() })
      // Without Google there is still the button of the app.
      .catch(console.error);
  }, [onSignedIn]);
  return <div id={GOOGLE_PROMPT_ID} />;
}
