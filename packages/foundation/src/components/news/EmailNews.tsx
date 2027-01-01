import type { EmailUnavailable } from "@shikanime-studio/accounts-sdk/email-news";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { AddressRefused } from "@shikanime-studio/accounts-sdk/email-news";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { Cause, Exit, Match } from "effect";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useStudioUser } from "../../auth/use-session";
import { EmailNewsKeys, newsPlacesAt } from "../../news/news-places";
import { useChange } from "../../use-change";
import { useOnlineField } from "../../use-online-only";

/** Whether the news of every app also comes by email. */
export function EmailNews({ accountsSite }: { accountsSite: string }) {
  const words = useStudioWords();
  const user = useStudioUser();
  return user ? (
    <OwnChoice accountsSite={accountsSite} />
  ) : (
    <EmailSwitch reason={user === null ? words.newsSignIn : undefined} />
  );
}

function OwnChoice({ accountsSite }: { accountsSite: string }) {
  const words = useStudioWords();
  const { change } = useChange();
  const page = useLanguage();
  const { emailAtom, setEmailAtom } = newsPlacesAt(accountsSite);
  const result = useAtomValue(emailAtom);
  const chosen = getOrElse(result, () => null);
  const set = useAtomSet(setEmailAtom, { mode: "promiseExit" });
  const [isRefused, setIsRefused] = useState(false);
  const isOn = chosen?.state === "on";

  const refusal = Match.typeTags<AddressRefused | EmailUnavailable, string>()({
    AddressRefused: () => words.newsEmailRefused,
    EmailUnavailable: () => words.newsEmailUnavailable,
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
  const onlineField = useOnlineField();
  return (
    <StudioSetting name={words.newsEmail}>
      <Switch
        changeAction={(isOn) => onChoose?.(isOn)}
        {...(reason === undefined ? {} : { disabledMessage: reason })}
        isDisabled={!onChoose}
        {...onlineField}
        isLabelHidden
        label={words.newsEmail}
        value={isOn}
      />
    </StudioSetting>
  );
}
