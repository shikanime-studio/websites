import type { Places } from "@shikanime-studio/boites-sdk/contract";
import { Button } from "@astryxdesign/core/Button";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useConnectGoogle } from "../../hooks/useConnectGoogle";
import { useWords } from "../../i18n/messages";

/** Leads to Google, or is greyed where nobody can connect a drive. */
export function ConnectGoogle({
  google,
}: {
  google: Exclude<Places["google"], "connected">;
}) {
  const t = useWords();
  const online = useOnlineOnly();
  const { connect, isConnecting } = useConnectGoogle();
  return (
    <Button
      isLoading={isConnecting}
      label={t(google === "lost" ? "storage.again" : "storage.connect")}
      onClick={() => void connect()}
      variant="primary"
      {...(google === "unavailable"
        ? { isDisabled: true, tooltip: t("storage.unavailable") }
        : online)}
    />
  );
}
