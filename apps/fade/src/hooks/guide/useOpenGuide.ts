import { useAtomSet } from "@effect/atom-react";
import { GuideAddress } from "@shikanime-studio/app/guide";
import { Spot } from "@shikanime-studio/guide";
import { useNavigate } from "@tanstack/react-router";
import { guideTrailAtom } from "../../lib/guide/guide-atoms";
import { useIsPhone } from "../useIsPhone";
import { usePanels } from "../workspace/usePanels";

/**
 * Opens the guide at a spot: beside the photo where there are panels, and as a
 * page on a phone. Only for the editor. Anything else links to the page.
 */
export function useOpenGuide(): (spot: Spot.Spot) => void {
  const dispatch = useAtomSet(guideTrailAtom);
  const { place, change } = usePanels();
  const isPhone = useIsPhone();
  const navigate = useNavigate();
  return (spot) => {
    if (isPhone) {
      void navigate({ href: Spot.toAddress(GuideAddress, spot) });
      return;
    }
    dispatch({ _tag: "open", spot });
    change({ _tag: "reveal", place, id: "guide" });
  };
}
