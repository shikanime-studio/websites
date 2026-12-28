import { createFileRoute } from "@tanstack/react-router";
import { driveHandlers } from "../../../lib/drive/drive-request";

/** The files of the studio's drive, for this site and for Fade. */
export const Route = createFileRoute("/api/drive/$")({
  server: { handlers: driveHandlers },
});
