import type { Camera as State } from "../../lib/camera/camera";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioOff } from "@shikanime-studio/design";
import { Camera } from "lucide-react";
import { useCameraOff } from "../../hooks/camera/useCameraOff";
import { useCameraWords } from "../../hooks/camera/useCameraWords";
import { useWords } from "../../i18n/messages";
import { isReady } from "../../lib/camera/camera";
import { cameraAtom, useCameraAtom } from "../../lib/camera/camera-atoms";
import { StartCommand } from "../ask/StartCommand";

/** Lets a camera on a cable put its photos in the open project. */
export function CameraConnection() {
  const t = useWords();
  const camera = useAtomValue(cameraAtom);
  const change = useAtomSet(useCameraAtom);
  const isOff = camera._tag === "Off";
  return (
    <section
      aria-label={t("camera")}
      className="flex w-full flex-col items-start gap-2"
    >
      <StudioOff reason={useCameraOff()}>
        {(off) => (
          <Button
            {...off}
            icon={<Camera aria-hidden className="h-4 w-4" />}
            label={t(isOff ? "camera.connect" : "camera.disconnect")}
            onClick={() => change(isOff ? "on" : "off")}
            size="sm"
            variant="secondary"
          />
        )}
      </StudioOff>
      <HowItIs camera={camera} />
    </section>
  );
}

const needsProgram = (camera: State) =>
  camera._tag === "NoProgram" && camera.companion._tag === "Away";

/** While one is not ready, its menu may have to be set first. */
const needsHelp = (camera: State) =>
  needsProgram(camera) || (camera._tag === "Told" && !isReady(camera));

function HowItIs({ camera }: { camera: State }) {
  const t = useWords();
  const words = useCameraWords();
  return (
    <>
      <div role="status">
        <Text type="supporting">{words(camera)}</Text>
      </div>
      {needsProgram(camera) && <StartCommand />}
      {needsHelp(camera) && (
        <Link href="/guide/connect-a-camera" type="supporting">
          {t("ask.companion.help")}
        </Link>
      )}
    </>
  );
}
