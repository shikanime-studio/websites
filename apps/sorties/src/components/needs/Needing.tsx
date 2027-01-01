import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useConnection } from "@shikanime-studio/foundation/attention/connection";
import { needing } from "@shikanime-studio/foundation/attention/needing";
import { useHasLocation } from "../../hooks/useHasLocation";
import { useWords } from "../../i18n/messages";

/** Greys what can't be used here, with why. Every need of a tool is listed. */
export const Needing = needing({
  connection: useConnection,
  location: function useLocationNeed() {
    const t = useWords();
    const words = useStudioWords();
    return useHasLocation()
      ? undefined
      : {
          label: words.unsupported,
          what: t("live.unsupported"),
          help: t("live.unsupportedHelp"),
        };
  },
});
