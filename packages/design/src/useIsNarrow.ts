import { useMediaQuery } from "@astryxdesign/core/hooks";

/**
 * As narrow as a phone, where one thing stands above the other. The same as
 * Tailwind's `max-md:`.
 */
export const useIsNarrow = (): boolean =>
  useMediaQuery("(max-width: 767.98px)");
