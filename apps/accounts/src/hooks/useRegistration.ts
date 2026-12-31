import type { Secret } from "../components/apps/AppSecret";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect } from "effect";
import { useState } from "react";
import { registerApp } from "../lib/apps";
import { redirectsOf } from "../lib/redirects";

/** An app that is typed, and sent to Accounts. It is empty again after that. */
export function useRegistration(onRegistered: (secret: Secret) => void) {
  const failure = useFailure();
  const [name, setName] = useState("");
  const [typed, setTyped] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const { addresses, refused } = redirectsOf(typed);

  const start = Effect.sync(() => {
    setIsSending(true);
    setWhy(null);
  });
  const finish = (secret: Secret) => {
    setName("");
    setTyped("");
    onRegistered(secret);
  };
  const register = start.pipe(
    Effect.andThen(registerApp(name.trim(), addresses)),
    Effect.matchCause({
      onFailure: (cause) => setWhy(failure(cause, nothingOwn)),
      onSuccess: finish,
    }),
    Effect.ensuring(Effect.sync(() => setIsSending(false))),
  );

  return {
    canSend: name.trim() !== "" && addresses.length > 0 && refused.length === 0,
    isSending,
    name,
    refused,
    send: () => void Effect.runPromise(register),
    setName,
    setTyped,
    typed,
    why,
  };
}
