import type { Camera } from "../../lib/camera/camera";
import { useAtomValue } from "@effect/atom-react";
import { useCameraWords } from "../../hooks/camera/useCameraWords";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWords } from "../../i18n/messages";
import { cameraAtom } from "../../lib/camera/camera-atoms";
import { StartCommand } from "../ask/StartCommand";

const isReady = (camera: Camera) =>
  camera._tag === "Told" && camera.state._tag === "ready";

/** Tells when no photos of the camera come in, whichever page is open. */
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
