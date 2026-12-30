import type { ThisDevice } from "../../lib/push/this-device";
import { Switch } from "@astryxdesign/core/Switch";
import { useToast } from "@astryxdesign/core/Toast";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { Off } from "@shikanime-studio/foundation/attention/off";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect, Exit, Fiber } from "effect";
import { useEffect, useState } from "react";
import { useWords } from "../../i18n/messages";
import { readThisDevice, turnOff, turnOn } from "../../lib/push/this-device";

/** Whether the phone or computer itself shows the news of every app. */
export function DeviceNews() {
  const t = useWords();
  const words = useStudioWords();
  const failure = useFailure();
  const language = useLanguage();
  const toast = useToast();
  const user = useStudioUser();
  const userId = user?.id;
  const [state, setState] = useState<ThisDevice>();
  const [hasAsked, setHasAsked] = useState(false);

  useEffect(() => {
    if (userId === undefined) return;
    // Without an answer the switch stays greyed, as nobody knows.
    const reading = Effect.runFork(
      readThisDevice(language).pipe(
        Effect.tap((found) => Effect.sync(() => setState(found))),
        Effect.ignore({ log: "Debug" }),
        Effect.andThen(Effect.sync(() => setHasAsked(true))),
      ),
    );
    return () => {
      Effect.runFork(Fiber.interrupt(reading));
    };
  }, [language, userId]);

  const choose = async (isOn: boolean) => {
    const exit = await Effect.runPromiseExit(
      isOn ? turnOn(language) : turnOff(),
    );
    if (Exit.isSuccess(exit)) return setState(exit.value);
    toast({
      body: failure(exit.cause, () => t("preferences.pushFailed")),
      type: "error",
    });
  };

  const isMissing = Boolean(user) && state === "missing";
  const reason =
    user === null
      ? words.newsSignIn
      : isMissing
        ? `${words.newsDeviceMissing} ${words.newsDeviceMissingHelp}`
        : state === "blocked"
          ? words.newsDeviceBlocked
          : undefined;
  const canChoose = Boolean(user) && (state === "on" || state === "off");

  // A label beside the switch may say why it is greyed, and would push it aside.
  const isKnown = user === null || hasAsked;

  return (
    <StudioSetting hint={words.newsDeviceHint} name={words.newsDevice}>
      {isKnown ? (
        <Off
          id="notifications"
          reason={
            isMissing
              ? {
                  label: words.unsupported,
                  what: words.newsDeviceMissing,
                  help: words.newsDeviceMissingHelp,
                }
              : undefined
          }
        >
          {/* The switch of Astryx takes the reason in words of its own. */}
          {() => (
            <Switch
              changeAction={choose}
              {...(reason === undefined ? {} : { disabledMessage: reason })}
              isDisabled={!canChoose}
              isLabelHidden
              label={words.newsDevice}
              value={canChoose && state === "on"}
            />
          )}
        </Off>
      ) : null}
    </StudioSetting>
  );
}
