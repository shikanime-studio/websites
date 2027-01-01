import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  accountAtom,
  keptAtom,
  letLookAtom,
  signOutAtom,
} from "../../lib/ask/accounts";
import { signInAddressAtom } from "../../lib/ask/sign-in";
import { problemOf } from "../../lib/ask/sign-in-problem";
import { SignInButton } from "./SignInButton";

/** An account at a provider: signing in there, or out again. */
export function Account({ provider }: { provider: OwnKey.ProviderId }) {
  const t = useWords();
  const account = useAtomValue(accountAtom(provider));
  const address = useAtomValue(signInAddressAtom(provider));
  const { name } = OwnKey.providers[provider];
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
  return <SignedInAccount provider={provider} />;
}

/** What its models may see, and the way out. */
function SignedInAccount({ provider }: { provider: OwnKey.ProviderId }) {
  const t = useWords();
  const looks = useAtomValue(keptAtom).lookers?.includes(provider) ?? false;
  const letLook = useAtomSet(letLookAtom);
  const [leaving, signOut] = useAtom(signOutAtom);
  const { name, keysAt } = OwnKey.providers[provider];
  return (
    <StudioSetting
      below={
        <div className="flex flex-col items-start gap-1">
          <Switch
            label={t("ai.look", { provider: name })}
            onChange={(isOn) =>
              letLook({ provider, may: isOn ? "look" : "ask" })
            }
            value={looks}
          />
          <StudioLeavingLink
            className="text-secondary inline-flex min-h-10 items-center text-xs underline"
            href={keysAt}
            target="_blank"
          >
            {t("ask.account", { provider: name })}
          </StudioLeavingLink>
        </div>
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
