import { Switch } from "@astryxdesign/core/Switch";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { Cause, Exit } from "effect";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useEffect, useState } from "react";
import { emailNewsAtom, EmailNewsKeys } from "../../lib/atoms";
import { AddressRefused } from "../../lib/email/choice-schema";
import { Client } from "../../rpc/client";

/** Whether the news of every app also comes by email. */
export function EmailNews() {
  const words = useStudioWords();
  const user = useStudioUser();
  return user ? (
    <OwnChoice />
  ) : (
    <EmailSwitch reason={user === null ? words.newsSignIn : undefined} />
  );
}

function OwnChoice() {
  const words = useStudioWords();
  const toast = useToast();
  const page = useLanguage();
  const result = useAtomValue(emailNewsAtom);
  const chosen = getOrElse(result, () => null);
  const set = useAtomSet(Client.mutation("setEmailNews"), {
    mode: "promiseExit",
  });
  const [isRefused, setIsRefused] = useState(false);
  const isOn = chosen?.state === "on";
  const language = chosen?.language;

  // The emails follow the language that is chosen on the same page.
  useEffect(() => {
    if (isOn && language !== page)
      void set({
        payload: { state: "on", language: page },
        reactivityKeys: EmailNewsKeys,
      });
  }, [isOn, language, page, set]);

  const choose = async (isOn: boolean) => {
    const exit = await set({
      payload: { state: isOn ? "on" : "off", language: page },
      reactivityKeys: EmailNewsKeys,
    });
    if (Exit.isSuccess(exit)) return;
    const isRefusal = Cause.squash(exit.cause) instanceof AddressRefused;
    setIsRefused(isRefusal);
    toast({
      body: isRefusal ? words.newsEmailRefused : words.newsNotSaved,
      type: "error",
    });
  };

  if (!chosen)
    return (
      <EmailSwitch reason={isFailure(result) ? words.newsFailed : undefined} />
    );
  // Who has it on can always turn it off.
  if (!isOn && (isRefused || chosen.address === "unverified"))
    return (
      <EmailSwitch
        reason={isRefused ? words.newsEmailRefused : words.newsEmailUnverified}
      />
    );
  return <EmailSwitch isOn={isOn} onChoose={choose} />;
}

/** Greyed without `onChoose`, and then `reason` says why. */
function EmailSwitch({
  isOn = false,
  onChoose,
  reason,
}: {
  isOn?: boolean;
  onChoose?: (isOn: boolean) => Promise<void>;
  reason?: string | undefined;
}) {
  const words = useStudioWords();
  return (
    <StudioSetting hint={words.newsEmailHint} name={words.newsEmail}>
      <Switch
        changeAction={(isOn) => onChoose?.(isOn)}
        {...(reason === undefined ? {} : { disabledMessage: reason })}
        isDisabled={!onChoose}
        isLabelHidden
        label={words.newsEmail}
        value={isOn}
      />
    </StudioSetting>
  );
}
