import { studioPageHead } from "@shikanime-studio/foundation/head";
import { SignInFailed } from "@shikanime-studio/foundation/sign-in-failed";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/sign-in-failed")({
  component: SignInFailed,
  head: () => studioPageHead("signInFailed", "Transfert"),
});
