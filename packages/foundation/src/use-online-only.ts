import { useIsOnline } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";

/**
 * For a key of what can't wait for a connection, where a label beside it has no
 * room: in rows, menus and bars. Without one it is greyed, and says why. The
 * sign of the header says it too, for those who can't hover.
 */
export function useOnlineOnly(): { isDisabled?: true; tooltip?: string } {
  const words = useStudioWords();
  return useIsOnline()
    ? {}
    : { isDisabled: true, tooltip: words.needsConnection };
}

/** The same for a switch or a list to choose from. */
export function useOnlineField(): {
  isDisabled?: true;
  disabledMessage?: string;
} {
  const words = useStudioWords();
  return useIsOnline()
    ? {}
    : { isDisabled: true, disabledMessage: words.needsConnection };
}
