import { studioRpc } from "@shikanime-studio/app/rpc-client";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Layer } from "effect";
import { swr } from "effect/reactivity/Atom";
import { group } from "./contract";

/** Written in the app, so that its server stays out of what browsers load. */
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

export const { Client, run } = studioRpc("reiya/Rpc", group, send, Layer.empty);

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
export const categoriesAtom = Client.query("getCategories", undefined);

/** For loaders. */
export const getCategories = () =>
  run((client) => client("getCategories", undefined));
