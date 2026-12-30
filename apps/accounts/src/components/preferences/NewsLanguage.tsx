import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { sectionInAddress } from "@shikanime-studio/design/settings";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useSearch } from "@tanstack/react-router";
import { Effect, Fiber, Schema } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { emailNewsAtom, EmailNewsKeys } from "../../lib/atoms";
import { readThisDevice } from "../../lib/push/this-device";
import { Client } from "../../rpc/client";

const isNewsOpen = Schema.is(
  Schema.Struct({ [sectionInAddress]: Schema.Literal("notifications") }),
);

/**
 * News that leaves the page, by email or to the device, comes in the language
 * of these settings. That is chosen in another section than the news, so this
 * is there whichever one is open.
 */
export function NewsLanguage() {
  const user = useStudioUser();
  const search = useSearch({ strict: false });
  // There the switch for this device tells the language itself.
  const isWithNews = isNewsOpen(search);
  if (!user) return null;
  return (
    <>
      <EmailLanguage />
      {isWithNews ? null : <DeviceLanguage key={user.id} />}
    </>
  );
}

/** When it fails they keep the one before, and the next visit tries again. */
function EmailLanguage() {
  const page = useLanguage();
  const chosen = getOrElse(useAtomValue(emailNewsAtom), () => null);
  const set = useAtomSet(Client.mutation("setEmailNews"), {
    mode: "promiseExit",
  });
  const isOn = chosen?.state === "on";
  const language = chosen?.language;
  useEffect(() => {
    if (isOn && language !== page)
      void set({
        payload: { state: "on", language: page },
        reactivityKeys: EmailNewsKeys,
      });
  }, [isOn, language, page, set]);
  return null;
}

function DeviceLanguage() {
  const language = useLanguage();
  useEffect(() => {
    const telling = Effect.runFork(
      readThisDevice(language).pipe(Effect.ignore({ log: "Debug" })),
    );
    return () => {
      Effect.runFork(Fiber.interrupt(telling));
    };
  }, [language]);
  return null;
}
