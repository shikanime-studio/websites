import { Button } from "@astryxdesign/core/Button";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Effect, Exit } from "effect";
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
  returnTo = "/settings",
  onError,
}: {
  /** The page of Accounts that they see next. */
  returnTo?: string;
  onError: (message: string) => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const failure = useFailure();
  // A page made on the server shows the button before it can answer a tap.
  const isReady = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

  return (
    <Button
      clickAction={async () => {
        const exit = await Effect.runPromiseExit(
          askAuth(() =>
            authClient.signIn.social({
              provider: "google",
              callbackURL: returnTo,
            }),
          ),
        );
        // Without an error, the browser is already leaving.
        if (Exit.isFailure(exit)) onError(failure(exit.cause, nothingOwn));
      }}
      isDisabled={!isReady}
      {...onlineOnly}
      label={t("login.google")}
      size="lg"
      variant="primary"
    />
  );
}
