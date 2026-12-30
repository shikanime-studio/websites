import { useAtomSet } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { isTroubleshootingAtom } from "../../lib/troubleshooting/troubleshooting-atoms";
import { useIsPhone } from "../useIsPhone";
import { usePanels } from "./usePanels";
import { useWorkspace } from "./useWorkspace";

/** Shows how Fade is doing: next to the photo, or in the settings of a phone. */
export function useTroubleshoot(): () => void {
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const { workspace, place } = useWorkspace();
  const { change } = usePanels();
  const show = useAtomSet(isTroubleshootingAtom);
  return () => {
    if (isPhone) {
      void navigate({
        to: "/settings",
        search: { workspace, section: "troubleshooting" },
      });
      return;
    }
    show(true);
    change({ _tag: "reveal", place, id: "troubleshooting" });
  };
}
