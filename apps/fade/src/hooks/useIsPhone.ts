import { useMediaQuery } from "@astryxdesign/core/hooks";

/**
 * A phone held upright, where the editor's panels lie under the photo. The same
 * as Tailwind's `max-md:portrait:`.
 */
export const useIsPhone = () =>
  useMediaQuery("(max-width: 767.98px) and (orientation: portrait)");

/** A phone either way: its bars and lists take as little as they can. */
export const useIsSmall = () =>
  useMediaQuery("(max-width: 767.98px), (max-height: 500px)");

/** Room for panels on both sides of the photo, and for words on buttons. */
export const useIsWide = () => useMediaQuery("(min-width: 1024px)");
