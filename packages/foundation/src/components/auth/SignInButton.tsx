import { Button } from "@astryxdesign/core/Button";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useDoors } from "../../auth/use-session";
import { useOnlineOnly } from "../../use-online-only";

/** The studio identity: one button, one Accounts Center, every app. */
export function SignInButton({
  callbackURL,
  hasMark = true,
  label,
  size = "sm",
  variant = "primary",
}: {
  /** Where to be once signed in. By default, the page they are on. */
  callbackURL?: string;
  hasMark?: boolean;
  label?: string;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary" | "ghost";
}) {
  const words = useStudioWords();
  const { signIn } = useDoors();
  const onlineOnly = useOnlineOnly();
  return (
    <Button
      clickAction={() => signIn(callbackURL)}
      icon={
        hasMark ? (
          <span className="flex size-4 items-center justify-center border border-current text-xs font-semibold">
            S
          </span>
        ) : undefined
      }
      label={label ?? words.signIn}
      size={size}
      variant={variant}
      {...onlineOnly}
    />
  );
}
