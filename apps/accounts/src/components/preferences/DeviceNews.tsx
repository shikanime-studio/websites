import type { ThisDevice } from "../../lib/push/this-device";
import { Switch } from "@astryxdesign/core/Switch";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { Off } from "@shikanime-studio/foundation/attention/off";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useOnlineField } from "@shikanime-studio/foundation/use-online-only";
import { useThisDevice } from "../../hooks/useThisDevice";

type Words = ReturnType<typeof useStudioWords>;

/** Why nobody can choose, once it is known that they are signed in. */
function reasonOf(words: Words, state: ThisDevice | undefined) {
  switch (state) {
    case "missing":
      return `${words.newsDeviceMissing} ${words.newsDeviceMissingHelp}`;
    case "blocked":
      return words.newsDeviceBlocked;
    default:
      return undefined;
  }
}

const missingIn = (words: Words) => ({
  label: words.unsupported,
  what: words.newsDeviceMissing,
  help: words.newsDeviceMissingHelp,
});

/** Whether the phone or computer itself shows the news of every app. */
export function DeviceNews() {
  const words = useStudioWords();
  const user = useStudioUser();
  const { choose, hasAsked, state } = useThisDevice(user?.id);
  const isSignedIn = Boolean(user);
  const canChoose = isSignedIn && (state === "on" || state === "off");
  // A label beside the switch may say why it is greyed, and would push it aside.
  const isKnown = user === null || hasAsked;

  return (
    <StudioSetting hint={words.newsDeviceHint} name={words.newsDevice}>
      {isKnown ? (
        <Off
          id="notifications"
          reason={
            isSignedIn && state === "missing" ? missingIn(words) : undefined
          }
        >
          {/* The switch of Astryx takes the reason in words of its own. */}
          {() => (
            <DeviceSwitch
              canChoose={canChoose}
              isOn={canChoose && state === "on"}
              reason={user === null ? words.newsSignIn : reasonOf(words, state)}
              onChoose={choose}
            />
          )}
        </Off>
      ) : null}
    </StudioSetting>
  );
}

function DeviceSwitch({
  canChoose,
  isOn,
  reason,
  onChoose,
}: {
  canChoose: boolean;
  isOn: boolean;
  reason: string | undefined;
  onChoose: (isOn: boolean) => Promise<void>;
}) {
  const words = useStudioWords();
  const onlineField = useOnlineField();
  return (
    <Switch
      changeAction={onChoose}
      {...(reason === undefined ? {} : { disabledMessage: reason })}
      isDisabled={!canChoose}
      {...onlineField}
      isLabelHidden
      label={words.newsDevice}
      value={isOn}
    />
  );
}
