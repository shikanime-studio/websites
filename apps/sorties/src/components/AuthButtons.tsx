import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";
import { MESSAGES } from "../i18n";
import { authClient } from "../lib/auth-client";
import { CALENDAR_SCOPES } from "../lib/config";

/**
 * Two different gestures, deliberately not the same button.
 *
 * Signing in is the studio Accounts Center — who you are. Connecting a calendar
 * is a Google grant on an account that already exists. Keeping them distinct is
 * what lets someone join a sortie first and hand over their calendar a moment
 * later, instead of being asked for free/busy before they even have a name.
 */

/**
 * The mark the studio uses for its own identity, not a Google product.
 *
 * `aria-hidden` matters here: without it the letter joins the accessible name
 * and a screen reader announces "S Continue with Shikanime Studio". The glyph
 * is decoration; the label is the word.
 */
function StudioMark() {
  return (
    <span
      aria-hidden="true"
      className="flex size-4 items-center justify-center rounded-[3px] border border-current text-[9px] font-semibold"
    >
      S
    </span>
  );
}

export function StudioSignInButton({
  size = "lg",
  label,
  callbackURL = "/",
}: {
  size?: "sm" | "md" | "lg";
  label?: string;
  callbackURL?: string;
}) {
  const [isLoading, setIsLoading] = useState(false);
  return (
    <Button
      label={isLoading ? MESSAGES.nav.signingIn : (label ?? MESSAGES.common.signInTitle)}
      variant="primary"
      size={size}
      icon={<StudioMark />}
      isLoading={isLoading}
      clickAction={() => {
        setIsLoading(true);
        return authClient.signIn
          .social({ provider: "accounts", callbackURL })
          .then(() => {
            // Navigating away; leaving the button spinning is the honest state.
          })
          .catch(() => {
            setIsLoading(false);
          });
      }}
    />
  );
}

/**
 * Connects Google Calendar to the signed-in studio account.
 *
 * `linkSocial` with the calendar scopes and a callback that lands back on the
 * sortie: one redirect out, one consent, back where you were. `disableSignUp`
 * on the provider guarantees this can never create a second user.
 */
export function ConnectCalendarButton({
  size = "md",
  label,
  callbackURL,
  onError,
}: {
  size?: "sm" | "md" | "lg";
  label?: string;
  callbackURL: string;
  onError?: (message: string) => void;
}) {
  const [isLoading, setIsLoading] = useState(false);
  return (
    <Button
      label={isLoading ? MESSAGES.share.reconnecting : (label ?? MESSAGES.share.connect)}
      variant="secondary"
      size={size}
      icon={<GoogleGlyph />}
      isLoading={isLoading}
      clickAction={() => {
        setIsLoading(true);
        return authClient
          .linkSocial({
            provider: "google",
            callbackURL,
            errorCallbackURL: callbackURL,
            scopes: [...CALENDAR_SCOPES],
          })
          .then(() => {
            // The call resolves once the redirect URL is ready; the browser is
            // already leaving, so the spinner stays until the page changes.
          })
          .catch((cause: unknown) => {
            setIsLoading(false);
            onError?.(
              cause instanceof Error ? cause.message : "Google did not answer.",
            );
          });
      }}
    />
  );
}

function GoogleGlyph() {
  return (
    <svg aria-hidden="true" height="14" viewBox="0 0 48 48" width="14">
      <path d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.4 17.6 9.5 24 9.5Z" fill="#4285F4" />
      <path d="M46.9 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.8c-.6 3-2.3 5.5-4.9 7.2l7.6 5.9C44.1 38 46.9 31.9 46.9 24.5Z" fill="#34A853" />
      <path d="M10.4 28.7a14.5 14.5 0 0 1 0-9.4l-7.8-6.1a24 24 0 0 0 0 21.6l7.8-6.1Z" fill="#FBBC05" />
      <path d="M24 48c6.2 0 11.5-2 15.5-5.6l-7.6-5.9c-2.1 1.4-4.8 2.3-7.9 2.3-6.4 0-11.7-3.9-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48Z" fill="#EA4335" />
    </svg>
  );
}
