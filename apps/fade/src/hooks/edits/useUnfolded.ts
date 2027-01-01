import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { settingActionAtom, settingsAtom } from "../../lib/settings";

/** Whether a tool is open under its name, which is kept for the next time. */
export function useUnfolded(tool: string, atFirst: boolean) {
  const { openModules } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  return {
    isOpen: openModules?.[tool] ?? atFirst,
    setIsOpen: (isOpen: boolean) =>
      setSetting({
        ...{ _tag: "set", id: "openModules" },
        value: { ...openModules, [tool]: isOpen },
      }),
  };
}
