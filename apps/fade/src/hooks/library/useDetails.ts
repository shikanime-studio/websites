import { useWindowInAddress } from "@shikanime-studio/design/router";

/** What is known of a photo and its project, over the photos of the Library. */
export function useDetails() {
  const [shown, show] = useWindowInAddress("details");
  const isOpen = shown !== null;
  return {
    isOpen,
    close: () => show(null),
    toggle: () => show(isOpen ? null : "open"),
  };
}
