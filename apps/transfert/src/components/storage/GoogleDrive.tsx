import type { Storage } from "../../lib/storage/storage-api";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useConnectGoogle } from "../../hooks/useConnectGoogle";
import { useWords } from "../../i18n/messages";
import { DisconnectGoogle } from "./DisconnectGoogle";

/** Connects someone's Google Drive, or says how it is. */
export function GoogleDrive({
  address,
  storage: { google, studio },
}: {
  address: string;
  storage: Storage;
}) {
  const t = useWords();
  const { connect, isConnecting } = useConnectGoogle(address);
  if (google === "connected") {
    return (
      <>
        <Text role="status">{t("storage.connected")}</Text>
        <DisconnectGoogle />
      </>
    );
  }
  const isLost = google === "lost";
  return (
    <>
      {isLost ? <Banner status="warning" title={t("storage.lost")} /> : null}
      {!isLost && studio === "room" ? (
        <Text size="sm">{t("storage.studio")}</Text>
      ) : null}
      {google === "unavailable" ? (
        <Text color="secondary" size="sm">
          {t("storage.unavailable")}
        </Text>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          isDisabled={google === "unavailable"}
          isLoading={isConnecting}
          label={t(isLost ? "storage.again" : "storage.connect")}
          onClick={() => void connect()}
          variant="primary"
        />
        {isLost ? <DisconnectGoogle /> : null}
      </div>
    </>
  );
}
