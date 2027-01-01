import type { Lack } from "./lack";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "../auth/use-session";
import { SignInButton } from "../components/auth/SignInButton";

/** What needs an account, until someone is signed in. The way in is beside it. */
export function useSignIn(): Lack {
  const words = useStudioWords();
  const user = useStudioUser();
  if (user === undefined) return "unknown";
  return user
    ? undefined
    : {
        kind: "toSetUp",
        label: words.signedOutShort,
        what: words.signedOut,
        remedy: <SignInButton hasMark={false} variant="secondary" />,
      };
}
