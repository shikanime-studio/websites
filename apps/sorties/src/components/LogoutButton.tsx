import { useTranslator } from "@astryxdesign/core/i18n";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomRefresh } from "@effect/atom-react";
import { notificationsAtom, sessionAtom, sortiesAtom } from "../lib/atoms";
import { authClient } from "../lib/auth-client";
import { LogOut } from "./icons";

export function LogoutButton() {
  const refreshSession = useAtomRefresh(sessionAtom);
  const refreshSorties = useAtomRefresh(sortiesAtom);
  const refreshNotifications = useAtomRefresh(notificationsAtom);
  const t = useTranslator();

  return (
    <IconButton
      clickAction={async () => {
        await authClient.signOut();
        refreshSession();
        refreshSorties();
        refreshNotifications();
      }}
      icon={<LogOut />}
      label={t("nav.signOut")}
      size="sm"
      tooltip={t("nav.signOut")}
      variant="ghost"
    />
  );
}
