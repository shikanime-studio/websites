import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { Declaration } from "../declaration";
import { Refused } from "../gate";
import { Panel, Used } from "../panel";
import {
  Facts,
  Incoming,
  Kept,
  NotDone,
  Outgoing,
  Pixels,
  Settings,
} from "../primitives";

/**
 * All that a module can say to the app. The module asks, and the app answers.
 * What comes out of the seal is checked against this, and nothing else is heard.
 */

/** What is called after the code of a module, to see whether it is one. */
export const CheckName = "isModule";

const error = Schema.Union([Refused, NotDone]);

export class ModuleRpcs extends RpcGroup.make(
  /** What it is. It starts when this is answered. */
  Rpc.make("declare", {
    payload: Declaration,
    /** How often to say that it is still there, in milliseconds. */
    success: Schema.Struct({ beat: Schema.Finite }),
  }),
  /** It is still there. */
  Rpc.make("alive"),
  /** Something in its code went wrong, and it goes on. */
  Rpc.make("trouble", { payload: { message: Schema.String } }),
  /** Shows this, in place of what it showed before. */
  Rpc.make("show", { payload: { panel: Panel } }),
  /** What people do in its panel. */
  Rpc.make("used", { success: Used, stream: true }),
  Rpc.make("kept", { success: Kept, error }),
  Rpc.make("keep", { payload: { kept: Kept }, error }),
  Rpc.make("look", { success: Pixels, error }),
  Rpc.make("know", { success: Facts, error }),
  Rpc.make("edit", { payload: { settings: Settings }, error }),
  Rpc.make("send", { payload: Outgoing, success: Incoming, error }),
) {}
