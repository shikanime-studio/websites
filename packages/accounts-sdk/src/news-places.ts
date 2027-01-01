import { SignedIn } from "@shikanime-studio/sdk/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { DeviceStateSchema } from "./devices";
import {
  AddressRefused,
  EmailNewsChoiceSchema,
  EmailNewsSchema,
  EmailUnavailable,
} from "./email-news";

/** Where Accounts answers the calls below. */
export const newsPlacesPath = "/rpc/news-places";

/** Where else the news of every app comes, as the settings of each show it. */
export class NewsPlacesRpcs extends RpcGroup.make(
  /** Whether this browser shows it, for who is signed in to Accounts there. */
  Rpc.make("getDeviceNews", { success: DeviceStateSchema.fields.state }),
  /** Ends that. Only a page of Accounts can begin it, as the browser asks. */
  Rpc.make("endDeviceNews"),
  Rpc.make("getEmailNews", { success: EmailNewsSchema }),
  Rpc.make("setEmailNews", {
    payload: EmailNewsChoiceSchema,
    error: Schema.Union([AddressRefused, EmailUnavailable]),
  }),
).middleware(SignedIn) {}
