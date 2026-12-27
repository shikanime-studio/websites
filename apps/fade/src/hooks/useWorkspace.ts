import type { Workspace } from "../lib/workspaces";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useIsPhone } from "./useIsPhone";

/** Where a window with room for tools starts. */
const First: Workspace = "color";

/**
 * The workspace in the address, so that a refresh and the back button keep to
 * it. Without one a phone shows only the photos.
 */
export function useWorkspace() {
  const { workspace } = useSearch({ from: "/" });
  const isPhone = useIsPhone();
  const navigate = useNavigate();

  const open = (next: Workspace | undefined) => {
    void navigate({
      to: "/",
      search: (prev: Record<string, unknown>) => ({ ...prev, workspace: next }),
    });
  };

  return { workspace: workspace ?? (isPhone ? undefined : First), open };
}

/** The settings, which lead back to this workspace. */
export function useSettingsAddress(): string {
  const { workspace } = useSearch({ from: "/" });
  return workspace ? `/settings?workspace=${workspace}` : "/settings";
}
