import type { Place, Workspace } from "../../lib/workspace/workspaces";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { placeOf } from "../../lib/workspace/workspaces";
import { useIsPhone } from "../useIsPhone";

/**
 * The workspace in the address, so that a refresh and the back button keep to
 * it. Without one a phone shows only the photos, and any other window has Edit.
 */
export function useWorkspace() {
  const { workspace } = useSearch({ from: "/" });
  const navigate = useNavigate();
  const isPhone = useIsPhone();

  const open = (next: Workspace | undefined) => {
    // Where there is a button for it, the photo stays as it is behind it.
    const change =
      next === "export" && !isPhone
        ? { modal: "export" as const }
        : { workspace: next };
    void navigate({
      to: "/",
      search: (prev: Record<string, unknown>) => ({ ...prev, ...change }),
    });
  };
  const openPlace = (next: Place) =>
    open(next === "library" ? "library" : undefined);

  return { workspace, place: placeOf(workspace), open, openPlace };
}

/** The settings, which lead back to this workspace. */
export function useSettingsAddress(): string {
  const { workspace } = useSearch({ from: "/" });
  return workspace ? `/settings?workspace=${workspace}` : "/settings";
}
