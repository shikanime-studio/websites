import type { RegisteredApp } from "@shikanime-studio/accounts-sdk/contract";
import type { AppChanges } from "../../hooks/useAppChanges";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import {
  useOnlineField,
  useOnlineOnly,
} from "@shikanime-studio/foundation/use-online-only";
import { nameOf, useAppChanges } from "../../hooks/useAppChanges";
import { useWords } from "../../i18n/messages";
import { AskFirst } from "./AskFirst";

/** An app: who made it, where it sends people back, and what can be changed. */
export function AppRow({ app, onChanged, onSecret }: AppChanges) {
  const changes = useAppChanges({ app, onChanged, onSecret });
  return (
    <li className="flex flex-col gap-3 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <Maker app={app} />
        <AppSwitch app={app} changes={changes} />
      </div>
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
      <Text size="sm" color="secondary">
        {app.maker ?? t("apps.studio")}
      </Text>
    </div>
  );
}

/** Whether people can sign in to it. Turning it off is asked about first. */
function AppSwitch({
  app,
  changes: { asking, isChanging, setAsking, switchTo },
}: ChangedAppProps) {
  const onlineField = useOnlineField();
  return (
    <Switch
      {...onlineField}
      isLabelHidden
      isLoading={isChanging && asking === null}
      label={nameOf(app)}
      onChange={(isOn) => (isOn ? void switchTo(true) : setAsking("off"))}
      value={app.isOn}
    />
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

function Actions({ app: { isOwn }, changes: { setAsking } }: ChangedAppProps) {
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
