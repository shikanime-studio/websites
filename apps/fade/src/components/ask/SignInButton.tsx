import type { ButtonProps } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { OwnKey } from "@shikanime-studio/harness";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { openSignIn, signInAddressAtom } from "../../lib/ask/sign-in";

/**
 * Leads to the provider in a window of its own, so that the open photos stay
 * open. It is a link as well, for a browser that opens no windows.
 */
export function SignInButton({
  provider,
  variant,
  children,
}: {
  provider: OwnKey.ProviderId;
  /** What it says, where the provider is named beside it. */
  children?: string;
  variant: NonNullable<ButtonProps["variant"]>;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const address = useAtomValue(signInAddressAtom(provider));
  const href = AsyncResult.isSuccess(address) ? address.value : undefined;
  return (
    <StudioLeavingButton
      {...(href === undefined
        ? { isDisabled: true }
        : {
            href,
            onClick: (event) => {
              if (openSignIn(href)) event.preventDefault();
            },
          })}
      label={t("ask.signIn", { provider: OwnKey.providers[provider].name })}
      {...onlineOnly}
      size="sm"
      target="_blank"
      variant={variant}
    >
      {children}
    </StudioLeavingButton>
  );
}
