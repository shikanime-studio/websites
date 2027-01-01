import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import { PageShell } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useEffect, useState } from "react";
import { useThisDevice } from "../../hooks/useThisDevice";
import { useWords } from "../../i18n/messages";

/** Has the browser ask, and closes once this device shows the news. */
export function DeviceNewsPage() {
  const t = useWords();
  const user = useStudioUser();
  const { choose, hasAsked, state } = useThisDevice(user?.id);
  const said = useSaid(Boolean(user), state);
  const isOn = Boolean(user) && state === "on";
  useEffect(() => {
    if (isOn) window.close();
  }, [isOn]);
  const isKnown = user === null || (user !== undefined && hasAsked);
  return (
    <PageShell>
      {isKnown ? (
        <EmptyState
          actions={user && state === "off" ? <TurnOn onPress={choose} /> : null}
          description={said}
          title={t("deviceNews.title")}
        />
      ) : (
        <Spinner label={t("deviceNews.title")} />
      )}
    </PageShell>
  );
}

function TurnOn({ onPress }: { onPress: (isOn: boolean) => Promise<void> }) {
  const t = useWords();
  const [isTurning, setIsTurning] = useState(false);
  return (
    <Button
      isLoading={isTurning}
      label={t("deviceNews.turnOn")}
      onClick={async () => {
        setIsTurning(true);
        await onPress(true);
        setIsTurning(false);
      }}
      variant="primary"
    />
  );
}

/** What the page says of this device, for who is signed in or nobody. */
function useSaid(
  isSignedIn: boolean,
  state: ReturnType<typeof useThisDevice>["state"],
): string {
  const t = useWords();
  const words = useStudioWords();
  if (!isSignedIn) return words.newsSignIn;
  switch (state) {
    case "missing":
      return `${words.newsDeviceMissing} ${words.newsDeviceMissingHelp}`;
    case "blocked":
      return words.newsDeviceBlocked;
    case "on":
      return words.newsDeviceHint;
    case undefined:
      return words.newsFailed;
    case "off":
      return t("deviceNews.body");
  }
}
