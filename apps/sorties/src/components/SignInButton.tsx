import { Button } from "@astryxdesign/core/Button";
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
  return (
    <Button
      clickAction={async () => {
        await authClient.signIn.social({ provider: "accounts", callbackURL });
      }}
      label={label ?? t("nav.continue")}
      size={size}
      variant={variant}
    />
  );
}
