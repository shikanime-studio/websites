import { Switch } from "@astryxdesign/core/Switch";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { useStudioUser } from "../../auth/use-session";
import { useDeviceNews } from "../../news/use-device-news";
import { useOnlineField } from "../../use-online-only";

/**
 * Whether this browser shows the news of every app. Accounts does it, so the
 * browser asks in a small window of Accounts when it is turned on.
 */
export function DeviceElsewhere({ accountsSite }: { accountsSite: string }) {
  const words = useStudioWords();
  const user = useStudioUser();
  return (
    <StudioSetting hint={words.newsDeviceHint} name={words.newsDevice}>
      {user ? (
        <OwnDevice accountsSite={accountsSite} />
      ) : (
        <DeviceSwitch reason={user === null ? words.newsSignIn : undefined} />
      )}
    </StudioSetting>
  );
}

/** Only drawn in a browser, where it is known who is there. */
function OwnDevice({ accountsSite }: { accountsSite: string }) {
  const words = useStudioWords();
  const { choose, isFailed, state } = useDeviceNews(accountsSite);
  if (!("PushManager" in window && "Notification" in window)) {
    return (
      <DeviceSwitch
        reason={`${words.newsDeviceMissing} ${words.newsDeviceMissingHelp}`}
      />
    );
  }
  return state === null ? (
    <DeviceSwitch reason={isFailed ? words.newsFailed : undefined} />
  ) : (
    <DeviceSwitch isOn={state === "on"} onChoose={choose} />
  );
}

/** Greyed without `onChoose`, and then `reason` says why. */
function DeviceSwitch({
  isOn = false,
  onChoose,
  reason,
}: {
  isOn?: boolean;
  onChoose?: (isOn: boolean) => Promise<void>;
  reason?: string | undefined;
}) {
  const words = useStudioWords();
  const onlineField = useOnlineField();
  return (
    <Switch
      changeAction={(isOn) => onChoose?.(isOn)}
      {...(reason === undefined ? {} : { disabledMessage: reason })}
      isDisabled={!onChoose}
      {...onlineField}
      isLabelHidden
      label={words.newsDevice}
      value={isOn}
    />
  );
}
