import type { Secret } from "../../components/apps/AppSecret";
import type { RegisteredApp } from "../../rpc/contract";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { AppSecret } from "../../components/apps/AppSecret";
import { RegisterApp } from "../../components/apps/RegisterApp";
import { ClosedPage } from "../../components/pages/ClosedPage";
import { useRole } from "../../hooks/useRole";
import { useWords } from "../../i18n/messages";
import { renewSecret } from "../../lib/apps";
import { appsAtom } from "../../lib/atoms";
import { may } from "../../lib/roles";
import { run } from "../../rpc/client";

export const Route = createFileRoute("/settings/apps")({
  // Read with the cookies of the browser.
  ssr: "data-only",
  component: AppsPage,
});

function AppsPage() {
  return may(useRole(), "app", "list") ? <Apps /> : <ClosedPage />;
}

function Apps() {
  const t = useWords();
  const result = useAtomValue(appsAtom);
  const refresh = useAtomRefresh(appsAtom);
  const [secret, setSecret] = useState<Secret | null>(null);

  const showSecret = (made: Secret) => {
    setSecret(made);
    refresh();
  };

  return (
    <PageShell>
      <StudioPageHeader lede={t("apps.lead")} title={t("apps.title")} />
      <div className="flex max-w-3xl flex-col gap-6">
        {secret ? (
          <AppSecret secret={secret} onDone={() => setSecret(null)} />
        ) : null}
        {isFailure(result) ? (
          <Text role="alert">{t("apps.unread")}</Text>
        ) : null}
        {isSuccess(result) && result.value.length === 0 ? (
          <Text color="secondary">{t("apps.none")}</Text>
        ) : null}
        {isSuccess(result) && result.value.length > 0 ? (
          <Card padding={0}>
            <ul className="divide-border divide-y">
              {result.value.map((app) => (
                <AppRow
                  key={app.clientId}
                  app={app}
                  onChanged={refresh}
                  onSecret={showSecret}
                />
              ))}
            </ul>
          </Card>
        ) : null}
        {!isFailure(result) && !isSuccess(result) ? (
          <StudioContentLoading />
        ) : null}
        <RegisterApp onRegistered={showSecret} />
      </div>
    </PageShell>
  );
}

function AppRow({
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
      <AlertDialog
        isOpen={asking === "secret"}
        onOpenChange={() => setAsking(null)}
        title={t("apps.newSecretTitle", { name })}
        description={t("apps.newSecretBody")}
        actionLabel={t("apps.newSecret")}
        cancelLabel={t("cancel")}
        isActionLoading={isWorking}
        onAction={() =>
          work(renewSecret(name, clientId), t("apps.newSecretFailed"), onSecret)
        }
      />
      <AlertDialog
        isOpen={asking === "off"}
        onOpenChange={() => setAsking(null)}
        title={t("apps.switchOffTitle", { name })}
        description={t("apps.switchOffBody")}
        actionLabel={t("apps.switchOff")}
        cancelLabel={t("cancel")}
        isActionLoading={isWorking}
        onAction={() => switchTo(false)}
      />
    </li>
  );
}
