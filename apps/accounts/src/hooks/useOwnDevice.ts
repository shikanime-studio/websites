import { useLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { Effect, Fiber } from "effect";
import { useEffect } from "react";
import { readThisDevice } from "../lib/push/this-device";

/** On every page: the news of who was here before is no longer shown here. */
export function useOwnDevice(): void {
  const language = useLanguage();
  const user = useStudioUser();
  const userId = user === null ? null : user?.id;

  useEffect(() => {
    if (userId === undefined) return;
    // Without an answer nothing changes, and the next page asks again.
    const reading = Effect.runFork(
      Effect.ignore(readThisDevice(language), { log: "Debug" }),
    );
    return () => {
      Effect.runFork(Fiber.interrupt(reading));
    };
  }, [language, userId]);
}
