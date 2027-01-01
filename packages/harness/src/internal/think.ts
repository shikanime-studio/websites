import type { Stream } from "@agentclientprotocol/sdk/unstable";
import type { Model } from "../model";
import type { OwnKey } from "../own-key";
import type { Options } from "./acp/session";
import type { Run } from "./run";
import { Effect } from "effect";
import { serve } from "./acp/harness-side";
import { keyed } from "./keyed-model";
import { written } from "./pi-model";

/** The harness where it was started, be that a page or a worker. */
export const think = (
  model: Model | OwnKey,
  options: Options,
  stream: Stream,
  run: Run,
): void =>
  serve(
    options,
    "key" in model
      ? keyed(model, run, options.reply)
      : Effect.sync(() => written(model, run)),
    stream,
    run,
  );
