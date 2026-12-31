import { useAtom } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { Effect } from "effect";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useWords } from "../i18n/messages";
import { thisDeviceAtom } from "../lib/push/device-atoms";
import { turnOff, turnOn } from "../lib/push/this-device";

/** Whether this browser shows the news of `userId`, and how to change it. */
export function useThisDevice(userId: string | undefined) {
  const t = useWords();
  const language = useLanguage();
  const { change } = useChange();
  const [result, setState] = useAtom(thisDeviceAtom({ userId, language }));

  const choose = async (isOn: boolean) => {
    const chosen = Effect.tap(isOn ? turnOn(language) : turnOff(), (state) =>
      Effect.sync(() => setState(state)),
    );
    await change(
      () => Effect.runPromiseExit(chosen),
      () => t("preferences.pushFailed"),
    );
  };

  return {
    choose,
    hasAsked: !isInitial(result),
    // Without an answer the switch stays greyed, as nobody knows.
    state: getOrElse(result, () => undefined),
  };
}
