import type { ComponentProps } from "react";
import { SignInButton as StudioSignInButton } from "@shikanime-studio/foundation/auth/client";
import { useWords } from "../../i18n/messages";

/** Sign in through the studio's Accounts Center, in the words of Sorties. */
export function SignInButton(
  props: Omit<ComponentProps<typeof StudioSignInButton>, "hasMark">,
) {
  const t = useWords();
  return (
    <StudioSignInButton
      hasMark={false}
      label={t("nav.continue")}
      size="lg"
      {...props}
    />
  );
}
