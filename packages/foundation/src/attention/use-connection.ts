import type { OffReason } from "@shikanime-studio/design";
import { useIsOnline } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";

/**
 * Why what needs a connection can't be used now, if it can't. The sign of the
 * header and every greyed part say the same, as it is one trouble.
 */
export function useConnection(): OffReason | undefined {
  const words = useStudioWords();
  return useIsOnline()
    ? undefined
    : {
        label: words.connectionNone,
        what: words.connectionLost,
        help: words.connectionLostHelp,
      };
}
