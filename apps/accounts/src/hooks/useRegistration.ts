import type { Secret } from "../components/apps/AppSecret";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { Task } from "@shikanime-studio/foundation/task";
import { useTask } from "@shikanime-studio/foundation/use-task";
import { Effect } from "effect";
import { useState } from "react";
import { registerApp } from "../lib/apps";
import { redirectsOf } from "../lib/redirects";

/** An app that is typed, and sent to Accounts. It is empty again after that. */
export function useRegistration(onRegistered: (secret: Secret) => void) {
  const [name, setName] = useState("");
  const [typed, setTyped] = useState("");
  const { run, task } = useTask();
  const { addresses, refused } = redirectsOf(typed);

  const finish = (secret: Secret) => {
    setName("");
    setTyped("");
    onRegistered(secret);
  };
  const register = Effect.tap(registerApp(name.trim(), addresses), (secret) =>
    Effect.sync(() => finish(secret)),
  );

  return {
    canSend: name.trim() !== "" && addresses.length > 0 && refused.length === 0,
    isSending: Task.$is("Running")(task),
    name,
    refused,
    send: () => void run(register, nothingOwn),
    setName,
    setTyped,
    typed,
    why: Task.$is("Failed")(task) ? task.why : null,
  };
}
