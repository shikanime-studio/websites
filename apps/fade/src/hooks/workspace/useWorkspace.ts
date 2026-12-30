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

/**
 * The workspace in the address, so that a refresh and the back button keep to
 * it. Without one a phone shows only the photos, and any other window has Edit.
 */
export function useWorkspace() {
  const { workspace: address } = useSearch({ from: "/project/{-$project}" });
  const places = useAtomValue(placesAtom);
  const navigate = useNavigate();
  const place = placeAt(address, places);

  const go = (workspace: string | undefined) => {
    void navigate({
      to: ".",
      search: (prev: Record<string, unknown>) => ({ ...prev, workspace }),
    });
  };
  const openPlace = (next: string) => go(addressOf(next));
  const open = (next: Workspace | undefined) => go(next);

  return {
    workspace: isWorkspace(address) ? address : undefined,
    place,
    open,
    openPlace,
  };
}

/** The end of a link to a page that leads back to this workspace. */
export function useWorkspaceSearch(): string {
  const { workspace } = useSearch({ from: "/project/{-$project}" });
  return searchOf(workspace);
}
