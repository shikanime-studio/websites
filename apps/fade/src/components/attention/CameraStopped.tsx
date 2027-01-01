import { useAtomValue } from "@effect/atom-react";
import { useAttention } from "@shikanime-studio/foundation/attention";
import { useCameraWords } from "../../hooks/camera/useCameraWords";
import { isReady } from "../../lib/camera/camera";
import { cameraAtom } from "../../lib/camera/camera-atoms";
import { StartCommand } from "../ask/StartCommand";

/** Tells when photos of a camera don't come in, whichever page is open. */
export function CameraStopped() {
  const camera = useAtomValue(cameraAtom);
  const words = useCameraWords();
  const what = isReady(camera) ? null : words(camera);
  const isAway =
    camera._tag === "NoProgram" && camera.companion._tag === "Away";
  useAttention(
    what === null
      ? undefined
      : { id: "camera", what, ...(isAway && { actions: <StartCommand /> }) },
  );
  return null;
}
