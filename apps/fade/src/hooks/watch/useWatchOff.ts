import type { OffReason } from "@shikanime-studio/design";
import { useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { cameraAtom } from "../../lib/camera/camera-atoms";
import { lackAtom } from "../../lib/compatibility/compatibility-atoms";
import { openFoldersAtom } from "../../lib/watch/watch-atoms";

/** Why no new photos can come in now, if that is so. A camera can bring some. */
export function useWatchOff(): OffReason | undefined {
  const t = useWords();
  const { unsupported } = useStudioWords();
  const advice = useAtomValue(lackAtom("watching"));
  const hasFolder = useAtomValue(openFoldersAtom).length > 0;
  const hasCamera = useAtomValue(cameraAtom)._tag !== "Off";
  if (hasCamera) return undefined;
  if (advice !== null) {
    return { label: unsupported, what: t("watch.cant"), help: t(advice) };
  }
  if (hasFolder) return undefined;
  return {
    label: t("watch.none"),
    what: t("watch.noFolder"),
    help: t("watch.toFolder"),
  };
}
