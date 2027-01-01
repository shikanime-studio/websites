import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Effect } from "effect";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useChange } from "../use-change";
import { DeviceNewsKeys, newsPlacesAt } from "./news-places";

/** Whether this browser shows the news of every app, and how to change it. */
export function useDeviceNews(accountsSite: string) {
  const words = useStudioWords();
  const { change } = useChange();
  const { beginDevice, deviceAtom, endDeviceAtom } = newsPlacesAt(accountsSite);
  const result = useAtomValue(deviceAtom);
  const readAgain = useAtomRefresh(deviceAtom);
  const end = useAtomSet(endDeviceAtom, { mode: "promiseExit" });

  const begin = async () => {
    await change(
      () => Effect.runPromiseExit(beginDevice),
      () => words.newsDeviceNoWindow,
    );
    // They may have closed it without a choice.
    readAgain();
  };
  const choose = async (isOn: boolean) => {
    if (isOn) return begin();
    await change(
      () => end({ payload: undefined, reactivityKeys: DeviceNewsKeys }),
      (never: never) => never,
    );
  };
  return {
    choose,
    isFailed: isFailure(result),
    state: getOrElse(result, () => null),
  };
}
