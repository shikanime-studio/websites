import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "../../components/profile/ProfilePage";
import { wordIn } from "../../i18n/messages";

export const Route = createFileRoute("/settings/profile")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: ProfilePage,
  head: () => pageHead(wordIn(currentLanguage(), "details"), "Accounts"),
});
