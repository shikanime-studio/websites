import type { FlagshipBinding } from "@cloudflare/flagship/server";
import type { Provider } from "@openfeature/server-sdk";
import { FlagshipServerProvider } from "@cloudflare/flagship/server";

/** The flags in Cloudflare Flagship. None in a Worker without the binding. */
export const flagshipProvider = (
  binding: FlagshipBinding | undefined,
): Provider | undefined => binding && new FlagshipServerProvider({ binding });
