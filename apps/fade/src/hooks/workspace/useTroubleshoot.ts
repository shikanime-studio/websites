import { useAtomSet } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { switchPluginAtom } from "../../lib/plugins/switch-atoms";
import { TroubleshootingId } from "../../lib/troubleshooting/troubleshooting";
import { useIsPhone } from "../useIsPhone";
import { usePanels } from "./usePanels";
import { useWorkspace } from "./useWorkspace";

/**
 * Switches the module on, and shows how Fade is doing: next to the photo, or in
 * the settings of a phone.
 */
export function useTroubleshoot(): () => void {
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const { workspace, place } = useWorkspace();
  const { change } = usePanels();
  const switchPlugin = useAtomSet(switchPluginAtom);
  return () => {
    switchPlugin({ id: TroubleshootingId, isOn: true });
    if (isPhone) {
      void navigate({
        to: "/settings",
        search: { workspace, section: TroubleshootingId },
      });
      return;
    }
    change({ _tag: "reveal", place, id: TroubleshootingId });
  };
}
