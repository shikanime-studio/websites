import { useIsOnline } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";

/**
 * For the button of what can't wait for a connection. Without one it is greyed,
 * and says why.
 */
export function useOnlineOnly(): { isDisabled?: true; tooltip?: string } {
  const words = useStudioWords();
  return useIsOnline()
    ? {}
    : { isDisabled: true, tooltip: words.needsConnection };
}
