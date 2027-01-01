import type { Secret } from "./AppSecret";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useRegistration } from "../../hooks/useRegistration";
import { useWords } from "../../i18n/messages";

/** Adds an app that can ask people for their account. */
export function RegisterApp({
  onRegistered,
}: {
  onRegistered: (secret: Secret) => void;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const app = useRegistration(onRegistered);
  return (
    <Card padding={5}>
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          app.send();
        }}
      >
        <Text weight="semibold">{t("apps.new")}</Text>
        <TextInput
          label={t("apps.name")}
          description={t("apps.nameHint")}
          value={app.name}
          onChange={app.setName}
        />
        <AddressesField
          refused={app.refused}
          typed={app.typed}
          onChange={app.setTyped}
        />
        <Button
          type="submit"
          label={t("apps.register")}
          variant="primary"
          isLoading={app.isSending}
          isDisabled={!app.canSend}
          {...onlineOnly}
        />
        {app.why !== null ? (
          <Text color="accent" size="sm" weight="semibold" role="alert">
            {app.why}
          </Text>
        ) : null}
      </form>
    </Card>
  );
}

/** Where the app sends people back, and the first address that can't be one. */
function AddressesField({
  refused: [wrong],
  typed,
  onChange,
}: {
  refused: readonly string[];
  typed: string;
  onChange: (typed: string) => void;
}) {
  const t = useWords();
  const status = wrong !== undefined && {
    type: "error" as const,
    message: t("apps.refused", { address: wrong }),
  };
  return (
    <TextArea
      label={t("apps.addresses")}
      description={t("apps.addressesHint")}
      value={typed}
      onChange={onChange}
      {...(status && { status })}
    />
  );
}
