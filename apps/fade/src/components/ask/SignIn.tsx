import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { problemOf } from "../../lib/ask/key-problem";
import { signInAddressAtom } from "../../lib/ask/sign-in";

const provider = OwnKey.providers.openrouter.name;

/** Leads to the provider in a new tab, so that the open photos stay open. */
export function SignIn() {
  const t = useWords();
  const address = useAtomValue(signInAddressAtom);
  if (AsyncResult.isFailure(address)) {
    return <Banner status="error" title={t(problemOf(address.cause))} />;
  }
  return (
    <StudioSetting hint={t("ask.signInWhy", { provider })} name={provider}>
      <Button
        {...(AsyncResult.isSuccess(address)
          ? { href: address.value }
          : { isDisabled: true })}
        label={t("ask.signIn", { provider })}
        rel="noopener"
        target="_blank"
        variant="primary"
      />
    </StudioSetting>
  );
}
