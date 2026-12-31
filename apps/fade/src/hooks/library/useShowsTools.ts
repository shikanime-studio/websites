import { PreviewId } from "@shikanime-studio/design/tiles/panels";
import { usePanels } from "../workspace/usePanels";
import { useDetails } from "./useDetails";

/** Whether something beside the photos is about the one that is marked. */
export function useShowsTools(): boolean {
  const { isOpen } = useDetails();
  const { panels, isShown } = usePanels();
  return isOpen || panels.some((one) => one.id !== PreviewId && isShown(one));
}
