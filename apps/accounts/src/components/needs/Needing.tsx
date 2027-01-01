import { useConnection } from "@shikanime-studio/foundation/attention/connection";
import { needing } from "@shikanime-studio/foundation/attention/needing";

/** Greys what can't be used here, with why. Every need of a tool is listed. */
export const Needing = needing({ connection: useConnection });
