import { StudioAttention, useIsOnline } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useAttention, useTroubles } from "../../attention/use-attention";

/** The warning sign of every app, with what can go wrong in all of them. */
export function Attention() {
  const words = useStudioWords();
  const isOnline = useIsOnline();
  useAttention(
    isOnline
      ? undefined
      : {
          id: "connection",
          what: words.connectionLost,
          help: words.connectionLostHelp,
        },
  );
  return <StudioAttention troubles={useTroubles()} />;
}
