import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { accountAtom, signOutAtom } from "../../lib/ask/accounts";
import { signInAddressAtom } from "../../lib/ask/sign-in";
import { problemOf } from "../../lib/ask/sign-in-problem";
import { SignInButton } from "./SignInButton";

/** An account at a provider: signing in there, or out again. */
export function Account({ provider }: { provider: OwnKey.ProviderId }) {
  const t = useWords();
  const account = useAtomValue(accountAtom(provider));
  const address = useAtomValue(signInAddressAtom(provider));
  const [leaving, signOut] = useAtom(signOutAtom);
  const { name, keysAt } = OwnKey.providers[provider];
  if (!account) {
    return (
      <StudioSetting
        below={
          AsyncResult.isFailure(address) && (
            <Banner status="error" title={t(problemOf(address.cause))} />
          )
        }
        hint={t(`ask.signInWhy.${provider}`)}
        name={name}
      >
        <SignInButton provider={provider} variant="secondary">
          {t("ask.signInShort")}
        </SignInButton>
      </StudioSetting>
    );
  }
  return (
    <StudioSetting
      below={
        <StudioLeavingLink
          className="text-secondary inline-flex min-h-10 items-center text-xs underline"
          href={keysAt}
          target="_blank"
        >
          {t("ask.account", { provider: name })}
        </StudioLeavingLink>
      }
      hint={<span role="status">{t("ask.signedIn", { provider: name })}</span>}
      name={name}
    >
      <Button
        isLoading={leaving.waiting}
        label={t("ask.signOut")}
        onClick={() => signOut(provider)}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}
