import { createFileRoute } from "@tanstack/react-router";
import { driveHandlers } from "../../../../../lib/drive/drive-request";

/** The files of a project, like those of a drive, for the people in it. */
export const Route = createFileRoute("/projects/$project/api/drive/$")({
  server: { handlers: driveHandlers },
});
