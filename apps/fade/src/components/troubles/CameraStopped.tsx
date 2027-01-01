import { useAtomValue } from "@effect/atom-react";
import { useCameraWords } from "../../hooks/camera/useCameraWords";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWords } from "../../i18n/messages";
import { isReady } from "../../lib/camera/camera";
import { cameraAtom } from "../../lib/camera/camera-atoms";
import { StartCommand } from "../ask/StartCommand";

/** Tells when photos of a camera don't come in, whichever page is open. */
export function CameraStopped() {
  const camera = useAtomValue(cameraAtom);
  const t = useWords();
  const words = useCameraWords();
  const what = isReady(camera) ? null : words(camera);
  const isAway =
    camera._tag === "NoProgram" && camera.companion._tag === "Away";
  useTrouble(
    what === null
      ? undefined
      : {
          id: "camera",
          label: t("problem.camera"),
          spot: "photos",
          what,
          ...(isAway && { actions: <StartCommand /> }),
        },
  );
  return null;
}
