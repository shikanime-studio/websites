import { useToast } from "@astryxdesign/core/Toast";
import { Cause, Exit } from "effect";
import { useWords } from "../../i18n/messages";
import { useWhy } from "../useWhy";
import { useSyncModule } from "./useSyncModule";

/** Syncing as a line of a menu, for what has no page. */
export function useSyncAction(key: string) {
  const t = useWords();
  const toast = useToast();
  const why = useWhy();
  const { field, isOn, sync } = useSyncModule(key);
  const turn = async () => {
    const exit = await sync(!isOn);
    if (Exit.isSuccess(exit) || Cause.hasInterruptsOnly(exit.cause)) return;
    toast({ body: why(exit.cause), type: "error" });
  };
  return {
    label: t(isOn ? "plugins.stopSync" : "box.sync"),
    isDisabled: field.isDisabled === true,
    run: () => void turn(),
  };
}
