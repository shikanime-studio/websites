import { createFileRoute } from "@tanstack/react-router";
import { driveHandlers } from "../../../lib/drive/drive-request";

/** Forgets where someone keeps their files. */
export const Route = createFileRoute("/api/storage/$")({
  server: { handlers: driveHandlers },
});
