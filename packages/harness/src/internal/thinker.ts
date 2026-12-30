import type { StreamFn } from "@earendil-works/pi-agent-core";
import type { Api, Model as PiModel } from "@earendil-works/pi-ai";
import type { ModelFailed } from "../model";

/** What Pi asks, wherever that runs. */
export interface Thinker {
  readonly info: PiModel<Api>;
  readonly streamFn: StreamFn;
  /** Whether it has room for the last asks only. */
  readonly isForgetful: boolean;
  /** Why the last reply failed. Only asked when it did. */
  readonly failure: () => ModelFailed;
}
