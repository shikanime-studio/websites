import type { OffReason } from "@shikanime-studio/design";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { isNobodyAtom } from "../../lib/program-key";
import { useIsTouchOnly } from "../useIsTouchOnly";

/** Why no camera can be connected now, if that is so. */
export function useCameraOff(): OffReason | undefined {
  const t = useWords();
  const isOnPhone = useIsTouchOnly();
  const isNobody = useAtomValue(isNobodyAtom);
  if (isOnPhone) {
    return {
      label: t("ask.companion.phone"),
      what: t("camera.cable"),
      help: t("camera.onComputer"),
    };
  }
  if (!isNobody) return undefined;
  return {
    label: t("camera.notYet"),
    what: t("camera.none"),
    help: t("camera.noKey"),
  };
}
