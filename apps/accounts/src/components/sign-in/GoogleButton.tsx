import { Button } from "@astryxdesign/core/Button";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { useSyncExternalStore } from "react";
import { useWords } from "../../i18n/messages";
import { authClient } from "../../lib/auth-client";

const never = () => () => {};

/**
 * Goes to Google in the same page. Google's own button opens a second window,
 * which some phone browsers leave blank. An app that asked for the sign-in is
 * remembered by the OAuth provider, which goes back to it afterwards.
 */
export function GoogleButton({
  onError,
}: {
  onError: (message: string) => void;
}) {
  const t = useWords();
  // A page made on the server shows the button before it can answer a tap.
  const isReady = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

  return (
    <Button
      clickAction={async () => {
        const { error } = await authClient.signIn.social({
          provider: "google",
          callbackURL: "/settings",
        });
        // Without an error, the browser is already leaving.
        if (error) onError(refusalOf(error, t("login.failed")));
      }}
      isDisabled={!isReady}
      label={t("login.google")}
      size="lg"
      variant="primary"
    />
  );
}
