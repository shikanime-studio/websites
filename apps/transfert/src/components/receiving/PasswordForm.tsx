import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TooFast } from "@shikanime-studio/app/access/too-fast";
import { MAX_PASSWORD_LENGTH } from "@shikanime-studio/app/sending/details";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { client } from "../../rpc/client";
import { WrongPassword } from "../../rpc/contract";

type Refusal = "receive.wrong" | "receive.tooFast" | "receive.noAnswer";

const refusalOf = (error: unknown): Refusal => {
  if (error instanceof WrongPassword) return "receive.wrong";
  if (error instanceof TooFast) return "receive.tooFast";
  return "receive.noAnswer";
};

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
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const unlock = async () => {
    if (!password) return;
    try {
      await client.unlockTransfer(id, password);
      onOpen();
    } catch (error) {
      setRefusal(refusalOf(error));
    }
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
