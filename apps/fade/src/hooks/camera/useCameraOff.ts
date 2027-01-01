import type { OffReason } from "@shikanime-studio/design";
import { useAtomValue } from "@effect/atom-react";
import { localKeyAtom } from "@shikanime-studio/foundation/assistant/local-key";
import { useWords } from "../../i18n/messages";
import { useIsTouchOnly } from "../useIsTouchOnly";

/** Why no camera can be connected now, if that is so. */
export function useCameraOff(): OffReason | undefined {
  const t = useWords();
  const isOnPhone = useIsTouchOnly();
  const hasNoKey = useAtomValue(localKeyAtom) === null;
  if (isOnPhone) {
    return {
      label: t("ask.companion.phone"),
      what: t("camera.cable"),
      help: t("camera.onComputer"),
    };
  }
  if (!hasNoKey) return undefined;
  return {
    label: t("camera.notYet"),
    what: t("camera.none"),
    help: t("camera.noKey"),
  };
}
