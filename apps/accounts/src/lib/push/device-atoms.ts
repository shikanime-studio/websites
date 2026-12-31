import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { ThisDevice } from "./this-device";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  family,
  make,
  withServerValueInitial,
  writable,
} from "effect/reactivity/Atom";
import { readThisDevice } from "./this-device";

/** Whose device it is asked to be, and the language that it is told news in. */
interface Asker {
  readonly userId: string | undefined;
  readonly language: Language;
}

/**
 * Whether this browser shows someone's news. Set to what it is since they chose
 * themselves. Without an answer nobody knows, and the failure is for us.
 */
export const thisDeviceAtom = family(({ userId, language }: Asker) => {
  const readAtom = make(
    userId === undefined
      ? Effect.never
      : Effect.tapCause(readThisDevice(language), (cause) =>
          Effect.logDebug(cause),
        ),
  );
  return writable(
    (get) => get(readAtom),
    (context, chosen: ThisDevice) =>
      context.setSelf(AsyncResult.success(chosen)),
    // Only a browser can be asked.
  ).pipe(withServerValueInitial);
});
