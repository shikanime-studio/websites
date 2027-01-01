import { useMediaQuery } from "@astryxdesign/core/hooks";

/** A phone or a tablet, where nobody starts programs of their own. */
export const useIsTouchOnly = () =>
  useMediaQuery("not all and (any-hover: hover)");
