import { placesHandlers } from "@shikanime-studio/foundation/places/server";
import { createFileRoute } from "@tanstack/react-router";
import { decided } from "../../lib/decided";
import { placesPolicy } from "../../lib/policy";
import { telemetry } from "../../lib/telemetry";

export const Route = createFileRoute("/api/places")({
  server: {
    handlers: placesHandlers({
      agent: "Sorties/1.0 (https://sorties.shikanime.studio)",
      policy: decided(placesPolicy),
      telemetry,
    }),
  },
});
