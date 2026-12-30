import { createFileRoute } from "@tanstack/react-router";
import { answerSubjects } from "../../rpc/subjects";

export const Route = createFileRoute("/rpc/subjects")({
  server: {
    handlers: {
      POST: ({ request }) => answerSubjects(request),
    },
  },
});
