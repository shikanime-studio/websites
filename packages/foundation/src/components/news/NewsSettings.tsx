import type { NewsApp } from "@shikanime-studio/accounts-sdk/news";
import type { ReactNode } from "react";
import { Switch } from "@astryxdesign/core/Switch";
import { useToast } from "@astryxdesign/core/Toast";
import { newsApps } from "@shikanime-studio/accounts-sdk/news";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import {
  StudioSetting,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import { Exit, Struct } from "effect";
import { useStudioUser } from "../../auth/use-session";
import { useNews } from "../../news/news-atoms";

/** Which apps may tell something, for whoever is signed in to Accounts. */
export function NewsSettings({
  accountsSite,
  own,
}: {
  accountsSite: string;
  /** What says where else they come, in the app that brings them there. */
  own?: ReactNode;
}) {
  const words = useStudioWords();
  const user = useStudioUser();
  return (
    <StudioSettingsRows>
      {user ? (
        <Choices accountsSite={accountsSite} />
      ) : (
        <Switches reason={user === null ? words.newsSignIn : undefined} />
      )}
      {own ?? <Elsewhere accountsSite={accountsSite} />}
    </StudioSettingsRows>
  );
}

/** Only Accounts brings news to a device or an address, for every app. */
function Elsewhere({ accountsSite }: { accountsSite: string }) {
  const words = useStudioWords();
  return [
    { name: words.newsDevice, hint: words.newsDeviceHint },
    { name: words.newsEmail, hint: words.newsEmailHint },
  ].map(({ name, hint }) => (
    <StudioSetting hint={hint} key={name} name={name}>
      <StudioLeavingButton
        href={`${accountsSite}/preferences?section=notifications`}
        label={words.newsDeviceElsewhere}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  ));
}

function Choices({ accountsSite }: { accountsSite: string }) {
  const words = useStudioWords();
  const toast = useToast();
  const { news, isFailed, perform } = useNews(accountsSite);

  const choose = async (app: NewsApp, isOn: boolean) => {
    const exit = await perform({
      _tag: "switchNews",
      app,
      state: isOn ? "on" : "muted",
    });
    if (Exit.isFailure(exit))
      toast({ body: words.newsNotSaved, type: "error" });
  };

  return news ? (
    <Switches muted={news.muted} onChoose={choose} />
  ) : (
    <Switches reason={isFailed ? words.newsFailed : undefined} />
  );
}

/** Greyed without `onChoose`, and then `reason` says why. */
function Switches({
  muted = [],
  onChoose,
  reason,
}: {
  muted?: readonly NewsApp[];
  onChoose?: (app: NewsApp, isOn: boolean) => Promise<void>;
  reason?: string | undefined;
}) {
  const words = useStudioWords();
  return Struct.keys(newsApps).map((app) => (
    <StudioSetting hint={words[newsApps[app]]} key={app} name={oneTapApps[app]}>
      <Switch
        changeAction={(isOn) => onChoose?.(app, isOn)}
        {...(reason === undefined ? {} : { disabledMessage: reason })}
        isDisabled={!onChoose}
        isLabelHidden
        label={oneTapApps[app]}
        value={Boolean(onChoose) && !muted.includes(app)}
      />
    </StudioSetting>
  ));
}
