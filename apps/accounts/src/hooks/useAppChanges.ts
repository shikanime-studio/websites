import type { RegisteredApp } from "@shikanime-studio/accounts-sdk/contract";
import type { Secret } from "../components/apps/AppSecret";
import { useAtomSet } from "@effect/atom-react";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { Effect } from "effect";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { renewSecret } from "../lib/apps";
import { Client } from "../rpc/client";

export interface AppChanges {
  readonly app: RegisteredApp;
  readonly onChanged: () => void;
  readonly onSecret: (secret: Secret) => void;
}

/** What people call an app, which may have no name. */
export const nameOf = ({ clientId, name }: RegisteredApp) => name ?? clientId;

/** What can be changed of an app, and which of it is asked about first. */
export function useAppChanges({ app, onChanged, onSecret }: AppChanges) {
  const t = useWords();
  const switchApp = useAtomSet(Client.mutation("switchApp"), {
    mode: "promiseExit",
  });
  const [asking, setAsking] = useState<"secret" | "off" | null>(null);
  const { change, isChanging } = useChange();
  const { clientId } = app;

  const switchTo = async (isOn: boolean) => {
    const isDone = await change(
      () => switchApp({ payload: { clientId, isOn } }),
      // Someone else took their role away, or the app, since the page opened.
      () => t("apps.notAllowed"),
    );
    setAsking(null);
    if (isDone) onChanged();
  };

  const renew = async () => {
    const task = Effect.tap(renewSecret(nameOf(app), clientId), (secret) =>
      Effect.sync(() => onSecret(secret)),
    );
    await change(() => Effect.runPromiseExit(task), nothingOwn);
    setAsking(null);
  };

  return { asking, isChanging, renew, setAsking, switchTo };
}
