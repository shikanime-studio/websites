import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";

/** Sign in through the studio's Accounts Center. */
export function SignInButton({
  callbackURL = "/",
  label,
  size = "lg",
  variant = "primary",
}: {
  /** Where to come back to. */
  callbackURL?: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary" | "ghost";
}) {
  const t = useWords();
  const studio = useStudioWords();
  const toast = useToast();
  return (
    <Button
      clickAction={async () => {
        const { error } = await authClient.signIn.social({
          provider: "accounts",
          callbackURL,
        });
        if (!error) return;
        toast({ body: refusalOf(error, studio.signInFailed), type: "error" });
      }}
      label={label ?? t("nav.continue")}
      size={size}
      variant={variant}
    />
  );
}
