import { rpcProtocol } from "@shikanime-studio/app/rpc-client";
import { swr } from "effect/reactivity/Atom";
import { Service as AtomRpcService } from "effect/reactivity/AtomRpc";
import { group } from "./contract";

export const Client = AtomRpcService()("reiya/Rpc", {
  group,
  protocol: rpcProtocol(),
});

/**
 * Kept for a while after its page is left, so that coming back shows it at
 * once. It is then read again behind what is on the screen.
 */
const KEPT = { timeToLive: "5 minutes" } as const;
const revalidated = swr({ staleTime: "1 minute" });

export const merchsAtom = revalidated(
  Client.query("getMerchs", undefined, KEPT),
);
export const artistsAtom = revalidated(
  Client.query("getArtists", undefined, KEPT),
);
export const eventsAtom = revalidated(
  Client.query("getEvents", undefined, KEPT),
);
export const charactersAtom = revalidated(
  Client.query("getCharacters", undefined, KEPT),
);
export const showcasesAtom = revalidated(
  Client.query("getShowcases", undefined, KEPT),
);
export const sessionAtom = Client.query("getSessionUser", undefined);
export const categoriesAtom = Client.query("getCategories", undefined);
