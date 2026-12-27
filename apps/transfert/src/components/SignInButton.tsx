import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";

/** The studio identity: one button, one Accounts Center, every app. */
export function SignInButton({
  size = "sm",
  callbackURL = "/",
}: {
  size?: "sm" | "md" | "lg";
  /** Where to be once signed in. */
  callbackURL?: string;
}) {
  const t = useWords();
  const [isLoading, setIsLoading] = useState(false);
  const toast = useToast();

  return (
    <Button
      clickAction={() => {
        setIsLoading(true);
        return authClient.signIn
          .social({ provider: "accounts", callbackURL })
          .then(({ error }) => {
            setIsLoading(false);
            if (!error) return;
            toast({
              body: refusalOf(error, t("signIn.failed")),
              type: "error",
            });
          });
      }}
      icon={
        <span className="flex size-4 items-center justify-center border border-current text-[9px] font-semibold">
          S
        </span>
      }
      isLoading={isLoading}
      label={t("signIn")}
      size={size}
      variant="primary"
    />
  );
}
