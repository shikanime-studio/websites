import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { decide } from "../../lib/consent";

/** Lets the app in or not, then goes back to it. */
export function ConsentChoice() {
  const t = useWords();
  const toast = useToast();
  const failure = useFailure();
  const [isWorking, setIsWorking] = useState(false);

  const answer = (accept: boolean) => {
    setIsWorking(true);
    void Effect.runPromise(
      decide(accept, window.location).pipe(
        // The reason is for us: it says nothing to who reads it.
        Effect.tapErrorTag("ConsentFailed", ({ reason }) =>
          Effect.logWarning(reason),
        ),
        Effect.matchCause({
          onFailure: (cause) => {
            toast({
              body: failure(cause, () => t("consent.failed")),
              type: "error",
            });
          },
          onSuccess: (address) => window.location.assign(address),
        }),
        Effect.ensuring(Effect.sync(() => setIsWorking(false))),
      ),
    );
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <Button
        label={t("consent.allow")}
        variant="primary"
        isDisabled={isWorking}
        onClick={() => answer(true)}
      />
      <Button
        label={t("consent.deny")}
        variant="secondary"
        isDisabled={isWorking}
        onClick={() => answer(false)}
      />
    </div>
  );
}
