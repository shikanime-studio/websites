import { refusalOf } from "@shikanime-studio/app/auth-words";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useEffect, useRef } from "react";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";
import { oneTapDestination } from "../lib/one-tap";

interface OneTapProps {
  onError?: (message: string) => void;
}

export function OneTap({ onError }: OneTapProps) {
  const t = useWords();
  const language = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current || !containerRef.current) {
      return;
    }
    startedRef.current = true;
    authClient.oneTap(
      {
        // No `callbackURL`: the OAuth provider answers the callback with
        // `{redirect, url}` and better-auth's redirect plugin follows it.
        // Passing one would make the plugin navigate there instead and
        // drop the authorization request.
        button: {
          container: "[data-one-tap-button]",
          config: {
            type: "standard",
            theme: "outline",
            size: "large",
            text: "continue_with",
            shape: "rectangular",
            locale: language,
          },
        },
      },
      {
        // Passing fetch options also stops the plugin's own `"/"` hop, and
        // the one-tap client does not run the redirect plugin, so follow the
        // provider's continuation (or open the account center) here.
        onSuccess: (ctx) => {
          window.location.assign(
            oneTapDestination(
              ctx.data as { redirect?: boolean; url?: string } | undefined,
            ),
          );
        },
        onError: (ctx) => {
          console.error(ctx.error);
          onError?.(refusalOf(ctx.error, t("login.failed")));
        },
      },
    );
  }, [language, onError, t]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div ref={containerRef} data-one-tap-button className="min-h-11" />
    </div>
  );
}
