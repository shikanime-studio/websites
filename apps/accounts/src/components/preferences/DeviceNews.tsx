import type { ThisDevice } from "../../lib/push/this-device";
import { Switch } from "@astryxdesign/core/Switch";
import { useToast } from "@astryxdesign/core/Toast";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { useEffect, useState } from "react";
import { readThisDevice, turnOff, turnOn } from "../../lib/push/this-device";

/** Whether the phone or computer itself shows the news of every app. */
export function DeviceNews() {
  const words = useStudioWords();
  const language = useLanguage();
  const toast = useToast();
  const user = useStudioUser();
  const userId = user?.id;
  const [state, setState] = useState<ThisDevice>();

  useEffect(() => {
    if (userId === undefined) return;
    let isLeft = false;
    readThisDevice(language).then(
      (found) => {
        if (!isLeft) setState(found);
      },
      () => undefined,
    );
    return () => {
      isLeft = true;
    };
  }, [language, userId]);

  const choose = async (isOn: boolean) => {
    try {
      setState(await (isOn ? turnOn(language) : turnOff()));
    } catch {
      toast({ body: words.newsNotSaved, type: "error" });
    }
  };

  const reason =
    user === null
      ? words.newsSignIn
      : state === "missing"
        ? words.newsDeviceMissing
        : state === "blocked"
          ? words.newsDeviceBlocked
          : undefined;
  const canChoose = Boolean(user) && (state === "on" || state === "off");

  return (
    <StudioSetting hint={words.newsDeviceHint} name={words.newsDevice}>
      <Switch
        changeAction={choose}
        {...(reason === undefined ? {} : { disabledMessage: reason })}
        isDisabled={!canChoose}
        isLabelHidden
        label={words.newsDevice}
        value={canChoose && state === "on"}
      />
    </StudioSetting>
  );
}
