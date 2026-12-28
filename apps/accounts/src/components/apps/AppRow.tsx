import type { RegisteredApp } from "../../rpc/contract";
import type { Secret } from "./AppSecret";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { Effect } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { renewSecret } from "../../lib/apps";
import { run } from "../../rpc/client";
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
  const toast = useToast();
  const name = given ?? clientId;
  const [asking, setAsking] = useState<"secret" | "off" | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  const work = <A, E>(
    task: Effect.Effect<A, E>,
    failure: string,
    done: (value: A) => void,
  ) => {
    setIsWorking(true);
    void Effect.runPromise(
      task.pipe(
        Effect.match({
          onFailure: () => {
            toast({ body: failure, type: "error" });
          },
          onSuccess: done,
        }),
        Effect.ensuring(
          Effect.sync(() => {
            setIsWorking(false);
            setAsking(null);
          }),
        ),
      ),
    );
  };

  const switchTo = (next: boolean) =>
    work(
      Effect.tryPromise(() =>
        run((client) => client("switchApp", { clientId, isOn: next })),
      ),
      t("apps.switchFailed"),
      onChanged,
    );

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
          isLoading={isWorking && asking === null}
          onClick={() => (isOn ? setAsking("off") : switchTo(true))}
        />
      </div>
      <AskFirst
        isOpen={asking === "secret"}
        title={t("apps.newSecretTitle", { name })}
        description={t("apps.newSecretBody")}
        action={t("apps.newSecret")}
        isWorking={isWorking}
        onCancel={() => setAsking(null)}
        onAction={() =>
          work(renewSecret(name, clientId), t("apps.newSecretFailed"), onSecret)
        }
      />
      <AskFirst
        isOpen={asking === "off"}
        title={t("apps.switchOffTitle", { name })}
        description={t("apps.switchOffBody")}
        action={t("apps.switchOff")}
        isWorking={isWorking}
        onCancel={() => setAsking(null)}
        onAction={() => switchTo(false)}
      />
    </li>
  );
}
