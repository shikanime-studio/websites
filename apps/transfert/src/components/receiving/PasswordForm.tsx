import type { WordKey } from "@shikanime-studio/design/i18n";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { MAX_PASSWORD_LENGTH } from "@shikanime-studio/transfert-sdk/details";
import { Effect, Match } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { client } from "../../rpc/client";

/** What to say of each thing that keeps a link closed. */
const refusalOf = Match.typeTags<
  Effect.Error<ReturnType<typeof client.unlockTransfer>>,
  WordKey<typeof useWords>
>()({
  LinkGone: () => "receive.gone",
  NoAnswer: () => "receive.noAnswer",
  TooFast: () => "receive.tooFast",
  WrongPassword: () => "receive.wrong",
});

interface PasswordFormProps {
  /** Of the link. */
  id: string;
  /** The files can be asked for from here on. */
  onOpen: () => void;
}

/** Asks for the password of a link before anything is said of its files. */
export function PasswordForm({ id, onOpen }: PasswordFormProps) {
  const t = useWords();
  const [password, setPassword] = useState("");
  const [refusal, setRefusal] = useState<ReturnType<typeof refusalOf> | null>(
    null,
  );
  const unlock = async () => {
    if (!password) return;
    await Effect.runPromise(
      Effect.match(client.unlockTransfer(id, password), {
        onFailure: (error) => setRefusal(refusalOf(error)),
        onSuccess: onOpen,
      }),
    );
  };
  return (
    <>
      <Text color="secondary">{t("receive.lockedBody")}</Text>
      <TextInput
        hasAutoFocus
        label={t("details.password")}
        onChange={(value) => {
          setPassword(value.slice(0, MAX_PASSWORD_LENGTH));
          setRefusal(null);
        }}
        onEnter={() => void unlock()}
        {...(refusal
          ? { status: { type: "error" as const, message: t(refusal) } }
          : {})}
        type="password"
        value={password}
        width="100%"
      />
      <Button
        clickAction={unlock}
        isDisabled={!password}
        label={t("receive.open")}
        variant="primary"
        width="100%"
      />
    </>
  );
}
