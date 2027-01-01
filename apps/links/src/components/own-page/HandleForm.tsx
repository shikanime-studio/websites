import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { NewHandleSchema } from "@shikanime-studio/accounts-sdk/handle";
import { Task } from "@shikanime-studio/foundation/task";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Option, Schema } from "effect";
import { useState } from "react";
import { useChooseHandle } from "../../hooks/useChooseHandle";
import { useWords } from "../../i18n/messages";
import { SITE } from "../../lib/config";
import { pageOf } from "../../lib/profiles";

const AtPrefix = /^\s*@/;
const readHandle = Schema.decodeUnknownOption(NewHandleSchema);

/** What is typed, until it is theirs. */
function useTyping(onDone: () => void) {
  const t = useWords();
  const [typed, setTyped] = useState("");
  const [isRefused, setIsRefused] = useState(false);
  const { choose, forget, task } = useChooseHandle();
  const handle = readHandle(typed.replace(AtPrefix, ""));
  const send = async () => {
    if (Option.isNone(handle)) return setIsRefused(true);
    if (await choose(handle.value)) onDone();
  };
  const type = (next: string) => {
    setTyped(next);
    setIsRefused(false);
    forget();
  };
  const why = Task.$is("Failed")(task) ? task.why : null;
  return {
    ...{ typed, type, send },
    handle: Option.getOrNull(handle),
    isSaving: Task.$is("Running")(task),
    wrong: isRefused ? t("handle.refused") : why,
  };
}

/** The handle that someone wants, with the address it gives their page. */
export function HandleForm({ onDone }: { onDone: () => void }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { typed, type, send, handle, isSaving, wrong } = useTyping(onDone);
  return (
    <div className="flex flex-col gap-4">
      <TextInput
        description={t("handle.rule")}
        hasAutoFocus
        label={t("handle.label")}
        onChange={type}
        onEnter={() => void send()}
        {...(wrong && { status: { type: "error", message: wrong } })}
        value={typed}
      />
      <p className="text-secondary text-sm break-all">
        {`${new URL(SITE).host}${pageOf(handle ?? "…")}`}
      </p>
      <Button
        isLoading={isSaving}
        label={t("handle.save")}
        onClick={() => void send()}
        variant="primary"
        width="100%"
        {...onlineOnly}
      />
    </div>
  );
}
