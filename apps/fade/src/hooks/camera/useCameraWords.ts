import type { Messages } from "@shikanime-studio/companion";
import type { Camera as State } from "../../lib/camera/camera";
import { useWords } from "../../i18n/messages";
import { wordOf } from "../../lib/ask/companion-words";
import { Camera } from "../../lib/camera/camera";
import { useWhy } from "../useWhy";

/** What to say of the camera, by how it is. */
export function useCameraWords(): (camera: State) => string | null {
  const t = useWords();
  const why = useWhy();
  const told = (state: Messages.CameraState) =>
    state._tag === "ready"
      ? t("camera.ready", { model: state.model })
      : t(`camera.${state._tag}`);
  return Camera.$match({
    Off: () => null,
    NoProgram: ({ companion }) =>
      t(companion._tag === "Away" ? "camera.away" : wordOf(companion)),
    Told: ({ state }) => told(state),
    NoProject: () => t("camera.noProject"),
    NotKept: ({ cause }) => why(cause, t("camera.notKept")),
    LeftOut: ({ name }) => t("camera.leftOut", { name }),
  });
}
