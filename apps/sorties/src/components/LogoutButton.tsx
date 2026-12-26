import { useTranslator } from "@astryxdesign/core/i18n";
import { IconButton } from "@astryxdesign/core/IconButton";
import { authClient } from "../lib/auth-client";
import { forgetDrafts } from "../lib/draft";
import { LogOut } from "./icons";

export function LogoutButton() {
  const t = useTranslator();

  return (
    <IconButton
      clickAction={async () => {
        await authClient.signOut();
        forgetDrafts(window.sessionStorage);
        // Loads the app again on purpose: nothing read for them stays.
        window.location.assign("/");
      }}
      icon={<LogOut />}
      label={t("nav.signOut")}
      size="sm"
      tooltip={t("nav.signOut")}
      variant="ghost"
    />
  );
}
