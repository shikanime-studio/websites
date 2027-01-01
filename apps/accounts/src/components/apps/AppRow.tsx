import type { RegisteredApp } from "@shikanime-studio/accounts-sdk/contract";
import type { AppChanges } from "../../hooks/useAppChanges";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { nameOf, useAppChanges } from "../../hooks/useAppChanges";
import { useWords } from "../../i18n/messages";
import { AskFirst } from "./AskFirst";

/** An app: who made it, where it sends people back, and what can be changed. */
export function AppRow({ app, onChanged, onSecret }: AppChanges) {
  const changes = useAppChanges({ app, onChanged, onSecret });
  return (
    <li className="flex flex-col gap-3 px-4 py-4">
      <Maker app={app} />
      <Addresses redirects={app.redirects} />
      <Actions app={app} changes={changes} />
      <Questions app={app} changes={changes} />
    </li>
  );
}

interface ChangedAppProps {
  app: RegisteredApp;
  changes: ReturnType<typeof useAppChanges>;
}

function Maker({ app }: { app: RegisteredApp }) {
  const t = useWords();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Text weight="semibold">{nameOf(app)}</Text>
      <Badge
        variant={app.isOn ? "info" : "neutral"}
        label={t(app.isOn ? "apps.on" : "apps.off")}
      />
      <Text size="sm" color="secondary">
        {app.maker ?? t("apps.studio")}
      </Text>
    </div>
  );
}

function Addresses({ redirects }: Pick<RegisteredApp, "redirects">) {
  return (
    <ul className="flex flex-col gap-0.5">
      {redirects.map((address) => (
        <li key={address} className="break-all">
          <Text size="sm" color="secondary">
            {address}
          </Text>
        </li>
      ))}
    </ul>
  );
}

function Actions({
  app: { isOn, isOwn },
  changes: { asking, isChanging, setAsking, switchTo },
}: ChangedAppProps) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        label={t("apps.newSecret")}
        size="sm"
        variant="secondary"
        isDisabled={!isOwn}
        {...(isOwn ? {} : { tooltip: t("apps.notOwn") })}
        {...onlineOnly}
        onClick={() => setAsking("secret")}
      />
      <Button
        label={t(isOn ? "apps.switchOff" : "apps.switchOn")}
        size="sm"
        variant="secondary"
        isLoading={isChanging && asking === null}
        {...onlineOnly}
        onClick={() => (isOn ? setAsking("off") : void switchTo(true))}
      />
    </div>
  );
}

/** What is asked before people of the app notice it. */
function Questions({
  app,
  changes: { asking, isChanging, renew, setAsking, switchTo },
}: ChangedAppProps) {
  const t = useWords();
  const name = nameOf(app);
  const shared = { isWorking: isChanging, onCancel: () => setAsking(null) };
  return (
    <>
      <AskFirst
        {...shared}
        isOpen={asking === "secret"}
        title={t("apps.newSecretTitle", { name })}
        description={t("apps.newSecretBody")}
        action={t("apps.newSecret")}
        onAction={() => void renew()}
      />
      <AskFirst
        {...shared}
        isOpen={asking === "off"}
        title={t("apps.switchOffTitle", { name })}
        description={t("apps.switchOffBody")}
        action={t("apps.switchOff")}
        onAction={() => void switchTo(false)}
      />
    </>
  );
}
