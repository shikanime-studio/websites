import type { Messages } from "@shikanime-studio/companion";
import type { Camera as State } from "../../lib/camera/camera";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { wordOf } from "../../lib/ask/companion-words";
import { Camera } from "../../lib/camera/camera";
import { useWhy } from "../useWhy";

const wordsOf = {
  ready: "camera.ready",
  busy: "camera.taken",
  wrongMode: "camera.wrongMode",
} as const satisfies Record<Messages.Plugged["state"], string>;

const states = ["ready", "busy", "wrongMode"] as const;

/** What to say of several, one sentence for those that are alike. */
function useFoundWords() {
  const t = useWords();
  const list = new Intl.ListFormat(formattingTag[useLanguage()]);
  return (cameras: ReadonlyArray<Messages.Plugged>) =>
    states
      .map((state) => ({
        state,
        models: cameras
          .filter((camera) => camera.state === state)
          .map(({ model }) => model),
      }))
      .filter(({ models }) => models.length > 0)
      .map(({ state, models }) =>
        t(wordsOf[state], {
          ...{ models: list.format(models), count: models.length },
        }),
      )
      .join(" ");
}

/** What to say of the camera, by how it is. */
export function useCameraWords(): (camera: State) => string | null {
  const t = useWords();
  const why = useWhy();
  const found = useFoundWords();
  const told = (state: Messages.CameraState) =>
    state._tag === "found" ? found(state.cameras) : t(`camera.${state._tag}`);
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
