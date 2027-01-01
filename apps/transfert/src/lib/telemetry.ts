import { Telemetry } from "@shikanime-studio/telemetry";
import { tracing } from "../platform";

/** What this Worker says of itself. Goes with whatever answers a request. */
export const telemetry = Telemetry.layerWorker({
  service: "transfert",
  tracing,
});
