import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";

/** The studio identity: one button, one Accounts Center, every app. */
export function SignInButton({ size = "sm" }: { size?: "sm" | "md" | "lg" }) {
  const t = useWords();
  const studio = useStudioWords();
  const [isLoading, setIsLoading] = useState(false);
  const toast = useToast();

  return (
    <Button
      clickAction={() => {
        setIsLoading(true);
        return authClient.signIn
          .social({ provider: "accounts", callbackURL: "/" })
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
      label={studio.signIn}
      size={size}
      variant="primary"
    />
  );
}
