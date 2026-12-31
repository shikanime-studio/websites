import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useIsPhone } from "../useIsPhone";

/**
 * What is known of a photo and its project, over the photos of the Library on a
 * phone. A window with more room has a panel for each part of it.
 */
export function useDetails() {
  const isPhone = useIsPhone();
  const [shown, show] = useWindowInAddress("details");
  const isOpen = isPhone && shown !== null;
  return {
    isOpen,
    close: () => show(null),
    toggle: () => show(isOpen ? null : "open"),
  };
}
