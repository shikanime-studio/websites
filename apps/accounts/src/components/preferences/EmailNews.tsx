import type { EmailUnavailable } from "../../lib/email/choice-schema";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { Cause, Exit, Match } from "effect";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useEffect, useState } from "react";
import { useChange } from "../../hooks/useChange";
import { useWords } from "../../i18n/messages";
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
  const t = useWords();
  const words = useStudioWords();
  const { change } = useChange();
  const page = useLanguage();
  const result = useAtomValue(emailNewsAtom);
  const chosen = getOrElse(result, () => null);
  const set = useAtomSet(Client.mutation("setEmailNews"), {
    mode: "promiseExit",
  });
  const [isRefused, setIsRefused] = useState(false);
  const isOn = chosen?.state === "on";
  const language = chosen?.language;

  // The emails follow the language that is chosen on the same page. When that
  // fails they keep the one before, and the next visit tries again.
  useEffect(() => {
    if (isOn && language !== page)
      void set({
        payload: { state: "on", language: page },
        reactivityKeys: EmailNewsKeys,
      });
  }, [isOn, language, page, set]);

  const refusal = Match.typeTags<AddressRefused | EmailUnavailable, string>()({
    AddressRefused: () => words.newsEmailRefused,
    EmailUnavailable: () => t("newsEmail.unavailable"),
  });
  const choose = async (isOn: boolean) => {
    await change(async () => {
      const exit = await set({
        payload: { state: isOn ? "on" : "off", language: page },
        reactivityKeys: EmailNewsKeys,
      });
      setIsRefused(
        Exit.isFailure(exit) &&
          Cause.squash(exit.cause) instanceof AddressRefused,
      );
      return exit;
    }, refusal);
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
