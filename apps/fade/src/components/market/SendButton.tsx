import type { NewVersion } from "@shikanime-studio/fade-sdk/shared-module";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { SignInButton } from "@shikanime-studio/foundation/auth/client";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";

interface SendButtonProps {
  id: string;
  /** Nothing while something is still wrong with it. */
  version: NewVersion | null;
  isSignedIn: boolean;
}

/** Sends what the form says, for who is signed in. */
export function SendButton({ id, version, isSignedIn }: SendButtonProps) {
  const t = useWords();
  const toast = useToast();
  const send = useAtomSet(Client.mutation("sendModule"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const onSend = async (payload: NewVersion) => {
    const isSent = await change(
      () => send({ payload, reactivityKeys: Market }),
      {
        SharesTooMany: "market.tooMany",
        SharedModuleNotFound: "market.notYours",
        SharedModuleStopped: "market.isStopped",
        UnfitSettings: "market.unfit",
      },
    );
    if (isSent) toast({ body: t("market.sent") });
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        isDisabled={!isSignedIn || version === null}
        isLoading={isChanging}
        label={t("market.send")}
        variant="primary"
        onClick={() => version && void onSend(version)}
      />
      {!isSignedIn && (
        <>
          <SignInButton
            callbackURL={`/modules/send?module=${encodeURIComponent(id)}`}
            size="md"
            variant="secondary"
          />
          <p className="studio-setting__hint m-0">{t("market.signIn")}</p>
        </>
      )}
    </div>
  );
}
