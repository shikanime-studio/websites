import type { ThisDevice } from "../lib/push/this-device";
import { useToast } from "@astryxdesign/core/Toast";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect, Exit, Fiber } from "effect";
import { useEffect, useState } from "react";
import { useWords } from "../i18n/messages";
import { readThisDevice, turnOff, turnOn } from "../lib/push/this-device";

/** Whether this browser shows the news of `userId`, and how to change it. */
export function useThisDevice(userId: string | undefined) {
  const t = useWords();
  const failure = useFailure();
  const language = useLanguage();
  const toast = useToast();
  const [state, setState] = useState<ThisDevice>();
  const [hasAsked, setHasAsked] = useState(false);

  useEffect(() => {
    if (userId === undefined) return;
    // Without an answer the switch stays greyed, as nobody knows.
    const reading = Effect.runFork(
      readThisDevice(language).pipe(
        Effect.tap((found) => Effect.sync(() => setState(found))),
        Effect.ignore({ log: "Debug" }),
        Effect.andThen(Effect.sync(() => setHasAsked(true))),
      ),
    );
    return () => {
      Effect.runFork(Fiber.interrupt(reading));
    };
  }, [language, userId]);

  const choose = async (isOn: boolean) => {
    const exit = await Effect.runPromiseExit(
      isOn ? turnOn(language) : turnOff(),
    );
    if (Exit.isSuccess(exit)) return setState(exit.value);
    toast({
      body: failure(exit.cause, () => t("preferences.pushFailed")),
      type: "error",
    });
  };

  return { choose, hasAsked, state };
}
