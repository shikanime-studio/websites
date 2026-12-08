import { Button } from "@astryxdesign/core/Button";
import { useState } from "react";
import { MESSAGES } from "../i18n";
import { authClient } from "../lib/auth-client";
import { CALENDAR_SCOPES } from "../lib/config";
import { GoogleMark } from "./marks";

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
      icon={<GoogleMark size={14} />}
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


