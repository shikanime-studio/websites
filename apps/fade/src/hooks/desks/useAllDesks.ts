import { useNavigate } from "@tanstack/react-router";

/** Opens the page with all workspaces. */
export function useAllDesks() {
  const navigate = useNavigate();
  return () => void navigate({ to: "/workspaces" });
}
