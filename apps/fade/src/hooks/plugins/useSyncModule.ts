import { useAtom, useAtomMount, useAtomValue } from "@effect/atom-react";
import { useOnlineField } from "@shikanime-studio/foundation/use-online-only";
import { useWords } from "../../i18n/messages";
import { prepareBoitesAtom } from "../../lib/drive/drive-atoms";
import {
  isSignedInAtom,
  placeOfModuleAtom,
  syncModuleAtom,
} from "../../lib/kept/kept-atoms";

/** Whether a module that someone added is synced, and what changes that. */
export function useSyncModule(key: string) {
  const t = useWords();
  const offline = useOnlineField();
  const isSignedIn = useAtomValue(isSignedInAtom);
  const place = useAtomValue(placeOfModuleAtom(key));
  const [setting, set] = useAtom(syncModuleAtom(key), { mode: "promiseExit" });
  useAtomMount(prepareBoitesAtom);
  const isOn = place !== "here";
  const needed = isSignedIn
    ? offline
    : { isDisabled: true, disabledMessage: t("plugins.signInToSync") };
  return {
    ...{ isOn, place, setting },
    /** It can always be turned off. */
    field: isOn ? {} : needed,
    sync: (isOn: boolean) => set({ key, isOn }),
  };
}
