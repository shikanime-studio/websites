import type { RegisteredApp } from "@shikanime-studio/accounts-sdk/contract";
import type { Secret } from "./AppSecret";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet } from "@effect/atom-react";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { Effect } from "effect";
import { useState } from "react";
import { useChange } from "../../hooks/useChange";
import { useWords } from "../../i18n/messages";
import { renewSecret } from "../../lib/apps";
import { Client } from "../../rpc/client";
import { AskFirst } from "./AskFirst";

/** An app: who made it, where it sends people back, and what can be changed. */
export function AppRow({
  app: { clientId, name: given, redirects, maker, isOwn, isOn },
  onChanged,
  onSecret,
}: {
  app: RegisteredApp;
  onChanged: () => void;
  onSecret: (secret: Secret) => void;
}) {
  const t = useWords();
  const switchApp = useAtomSet(Client.mutation("switchApp"), {
    mode: "promiseExit",
  });
  const name = given ?? clientId;
  const [asking, setAsking] = useState<"secret" | "off" | null>(null);
  const { change, isChanging } = useChange();

  const switchTo = async (isNextOn: boolean) => {
    const isDone = await change(
      () => switchApp({ payload: { clientId, isOn: isNextOn } }),
      // Someone else took their role away, or the app, since the page opened.
      () => t("apps.notAllowed"),
    );
    setAsking(null);
    if (isDone) onChanged();
  };

  const renew = async () => {
    const task = Effect.tap(renewSecret(name, clientId), (secret) =>
      Effect.sync(() => onSecret(secret)),
    );
    await change(() => Effect.runPromiseExit(task), nothingOwn);
    setAsking(null);
  };

  return (
    <li className="flex flex-col gap-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Text weight="semibold">{name}</Text>
        <Badge
          variant={isOn ? "info" : "neutral"}
          label={t(isOn ? "apps.on" : "apps.off")}
        />
        <Text size="sm" color="secondary">
          {maker ?? t("apps.studio")}
        </Text>
      </div>
      <ul className="flex flex-col gap-0.5">
        {redirects.map((address) => (
          <li key={address} className="break-all">
            <Text size="sm" color="secondary">
              {address}
            </Text>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          label={t("apps.newSecret")}
          size="sm"
          variant="secondary"
          isDisabled={!isOwn}
          {...(isOwn ? {} : { tooltip: t("apps.notOwn") })}
          onClick={() => setAsking("secret")}
        />
        <Button
          label={t(isOn ? "apps.switchOff" : "apps.switchOn")}
          size="sm"
          variant="secondary"
          isLoading={isChanging && asking === null}
          onClick={() => (isOn ? setAsking("off") : void switchTo(true))}
        />
      </div>
      <AskFirst
        isOpen={asking === "secret"}
        title={t("apps.newSecretTitle", { name })}
        description={t("apps.newSecretBody")}
        action={t("apps.newSecret")}
        isWorking={isChanging}
        onCancel={() => setAsking(null)}
        onAction={() => void renew()}
      />
      <AskFirst
        isOpen={asking === "off"}
        title={t("apps.switchOffTitle", { name })}
        description={t("apps.switchOffBody")}
        action={t("apps.switchOff")}
        isWorking={isChanging}
        onCancel={() => setAsking(null)}
        onAction={() => void switchTo(false)}
      />
    </li>
  );
}
