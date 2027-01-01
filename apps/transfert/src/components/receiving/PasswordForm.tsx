import type { WordKey } from "@shikanime-studio/design/i18n";
import type { Effect } from "effect";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { MAX_PASSWORD_LENGTH } from "@shikanime-studio/transfert-sdk/details";
import { Exit, Match, Option } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { fn, Reset } from "effect/reactivity/Atom";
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

/** Tries a password that it is set to. */
const unlockingAtom = (id: string) =>
  fn((password: string) => client.unlockTransfer(id, password));

interface PasswordFormProps {
  /** Of the link. */
  id: string;
  /** The files can be asked for from here on. */
  onOpen: () => void;
}

/** Asks for the password of a link before anything is said of its files. */
export function PasswordForm({ id, onOpen }: PasswordFormProps) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const [password, setPassword] = useState("");
  const [unlockAtom] = useState(() => unlockingAtom(id));
  const [answer, unlock] = useAtom(unlockAtom, { mode: "promiseExit" });
  const reset = useAtomSet(unlockAtom);
  const refusal = Option.map(AsyncResult.error(answer), refusalOf);
  const open = async () => {
    if (password && Exit.isSuccess(await unlock(password))) onOpen();
  };
  return (
    <>
      <Text color="secondary">{t("receive.lockedBody")}</Text>
      <TextInput
        hasAutoFocus
        label={t("details.password")}
        onChange={(value) => {
          setPassword(value.slice(0, MAX_PASSWORD_LENGTH));
          // What was refused was the one before. One that is tried goes on.
          if (!answer.waiting) reset(Reset);
        }}
        onEnter={() => void open()}
        {...(Option.isSome(refusal) && {
          status: { type: "error" as const, message: t(refusal.value) },
        })}
        type="password"
        value={password}
        width="100%"
      />
      <Button
        clickAction={open}
        isDisabled={!password}
        {...onlineOnly}
        label={t("receive.open")}
        variant="primary"
        width="100%"
      />
    </>
  );
}
