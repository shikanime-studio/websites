import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { sectionInAddress } from "@shikanime-studio/design/settings";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import {
  EmailNewsKeys,
  newsPlacesAt,
} from "@shikanime-studio/foundation/news/places";
import { useSearch } from "@tanstack/react-router";
import { Effect, Fiber, Schema } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { SITE } from "../../lib/config";
import { readThisDevice } from "../../lib/push/this-device";

const isNewsOpen = Schema.is(
  Schema.Struct({ [sectionInAddress]: Schema.Literal("notifications") }),
);

/**
 * News that leaves the page, by email or to the device, comes in the language
 * of the app. That can be chosen away from the news, so this is on every page.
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
  const { emailAtom, setEmailAtom } = newsPlacesAt(SITE);
  const chosen = getOrElse(useAtomValue(emailAtom), () => null);
  const set = useAtomSet(setEmailAtom, { mode: "promiseExit" });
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
