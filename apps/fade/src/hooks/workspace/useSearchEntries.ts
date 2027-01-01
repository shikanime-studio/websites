import type { SearchEntry } from "../../lib/workspace/search-entry";
import { useEditEntries } from "../search/useEditEntries";
import { useGroupEntries } from "../search/useGroupEntries";
import { usePageEntries } from "../search/usePageEntries";
import { usePanelEntries } from "../search/usePanelEntries";
import { usePhotoEntries } from "../search/usePhotoEntries";
import { useSliderEntries } from "../search/useSliderEntries";
import { useToolEntries } from "../search/useToolEntries";
import { useWorkspaceEntries } from "../search/useWorkspaceEntries";

/** Everything that the search can find and do now. */
export function useSearchEntries(): readonly SearchEntry[] {
  return [
    ...useWorkspaceEntries(),
    ...useToolEntries(),
    ...useSliderEntries(),
    ...useGroupEntries(),
    ...useEditEntries(),
    ...usePanelEntries(),
    ...usePhotoEntries(),
    ...usePageEntries(),
  ];
}
