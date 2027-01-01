import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomValue } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import {
  addressOf,
  isWorkspace,
  placeAt,
  searchOf,
} from "../../lib/workspace/workspaces";
import { useIsPhone } from "../useIsPhone";

/**
 * The workspace in the address, so that a refresh and the back button keep to
 * it. Without one a phone shows only the photos, and any other window has Edit.
 */
export function useWorkspace() {
  const { workspace: address } = useSearch({ from: "/project/{-$project}" });
  const places = useAtomValue(placesAtom);
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const place = placeAt(address, places);

  const go = (workspace: string | undefined, details?: "open") => {
    void navigate({
      to: ".",
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        ...{ workspace, details },
      }),
    });
  };
  const openPlace = (next: string) => go(addressOf(next));
  /** On a phone, the tools of the Library are in its details. */
  const open = (next: Workspace | undefined) =>
    go(next, isPhone && next === "library" ? "open" : undefined);

  return {
    workspace: isWorkspace(address) ? address : undefined,
    place,
    open,
    openPlace,
  };
}

/**
 * The end of a link to a page that leads back to this workspace. Any page may
 * ask, as the pages around the editor keep the workspace in their address too.
 */
export function useWorkspaceSearch(): string {
  const { workspace } = useSearch({ strict: false });
  return searchOf(workspace);
}
