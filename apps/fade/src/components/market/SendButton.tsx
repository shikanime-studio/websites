import type {
  Audience,
  NewVersion,
} from "@shikanime-studio/fade-sdk/shared-module";
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";
import { Needing } from "../attention/Needing";

interface SendButtonProps {
  audience: Audience;
  /** Nothing while something is still wrong with it. */
  version: NewVersion | null;
  /** What else there is to do with one that was shared. */
  children?: ReactNode;
}

/** Sends a version, and says how it went. */
function useSending() {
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
        AlreadyOnMarket: "market.linkNot",
        SharesTooMany: "market.tooMany",
        SharedModuleNotFound: "market.notYours",
        SharedModuleStopped: "market.isStopped",
        UnfitPictures: "market.unfitPictures",
        UnfitSettings: "market.unfit",
      },
    );
    if (!isSent) return;
    toast({
      body: t(payload.audience === "link" ? "market.linked" : "market.sent"),
    });
  };
  return { onSend, isChanging };
}

/** Sends what the form says, for who is signed in. */
export function SendButton({ audience, version, children }: SendButtonProps) {
  const t = useWords();
  const { onSend, isChanging } = useSending();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Needing
        of={["signIn", "connection"]}
        say={{ signIn: { what: t("market.signIn") } }}
      >
        {(off) => (
          <Button
            {...off}
            isDisabled={off.isDisabled === true || version === null}
            isLoading={isChanging}
            label={t(audience === "link" ? "market.shareNow" : "market.send")}
            variant="primary"
            onClick={() => version && void onSend(version)}
          />
        )}
      </Needing>
      {children}
    </div>
  );
}
