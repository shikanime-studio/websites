import type { Secret } from "./AppSecret";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { registerApp } from "../../lib/apps";
import { redirectsOf } from "../../lib/redirects";

/** Adds an app that can ask people for their account. */
export function RegisterApp({
  onRegistered,
}: {
  onRegistered: (secret: Secret) => void;
}) {
  const t = useWords();
  const [name, setName] = useState("");
  const [typed, setTyped] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const failure = useFailure();
  const { addresses, refused } = redirectsOf(typed);
  const [wrong] = refused;

  const register = Effect.sync(() => {
    setIsSending(true);
    setWhy(null);
  }).pipe(
    Effect.andThen(registerApp(name.trim(), addresses)),
    Effect.matchCause({
      onFailure: (cause) => setWhy(failure(cause, nothingOwn)),
      onSuccess: (secret) => {
        setName("");
        setTyped("");
        onRegistered(secret);
      },
    }),
    Effect.ensuring(Effect.sync(() => setIsSending(false))),
  );

  return (
    <Card padding={5}>
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void Effect.runPromise(register);
        }}
      >
        <Text weight="semibold">{t("apps.new")}</Text>
        <TextInput
          label={t("apps.name")}
          description={t("apps.nameHint")}
          value={name}
          onChange={setName}
        />
        <TextArea
          label={t("apps.addresses")}
          description={t("apps.addressesHint")}
          value={typed}
          onChange={setTyped}
          {...(wrong === undefined
            ? {}
            : {
                status: {
                  type: "error" as const,
                  message: t("apps.refused", { address: wrong }),
                },
              })}
        />
        {why !== null ? (
          <Text color="accent" size="sm" weight="semibold" role="alert">
            {why}
          </Text>
        ) : null}
        <Button
          type="submit"
          label={t("apps.register")}
          variant="primary"
          isLoading={isSending}
          isDisabled={
            !name.trim() || addresses.length === 0 || refused.length > 0
          }
        />
      </form>
    </Card>
  );
}
