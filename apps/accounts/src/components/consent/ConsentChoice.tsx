import { Button } from "@astryxdesign/core/Button";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Effect } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { decide } from "../../lib/consent";

/** Answers the app, and goes back to it. */
const answered = (accept: boolean) =>
  decide(accept, window.location).pipe(
    // The reason is for us: it says nothing to who reads it.
    Effect.tapErrorTag("ConsentFailed", ({ reason }) =>
      Effect.logWarning(reason),
    ),
    Effect.tap((address) => Effect.sync(() => window.location.assign(address))),
  );

/** Lets the app in or not, then goes back to it. */
export function ConsentChoice() {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { change, isChanging } = useChange();
  const [given, setGiven] = useState<boolean | null>(null);

  const answer = (accept: boolean) => {
    setGiven(accept);
    void change(
      () => Effect.runPromiseExit(answered(accept)),
      () => t("consent.failed"),
    );
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <Button
        label={t("consent.allow")}
        variant="primary"
        isDisabled={isChanging}
        isLoading={isChanging && given === true}
        {...onlineOnly}
        onClick={() => answer(true)}
      />
      <Button
        label={t("consent.deny")}
        variant="secondary"
        isDisabled={isChanging}
        isLoading={isChanging && given === false}
        {...onlineOnly}
        onClick={() => answer(false)}
      />
    </div>
  );
}
