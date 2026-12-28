import { createFileRoute } from "@tanstack/react-router";
import { driveHandlers } from "../../lib/drive/drive-request";

/** Which projects of someone have a folder, for this site and for Fade. */
export const Route = createFileRoute("/api/projects")({
  server: { handlers: driveHandlers },
});
