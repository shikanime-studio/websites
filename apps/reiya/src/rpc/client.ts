import {
  Artist,
  CardData,
  Category,
  Convention,
  Item,
  LONGEST_WORDS,
  ReiyaRpcs,
} from "@shikanime-studio/reiya-sdk/contract";
import { OwnMerch } from "@shikanime-studio/reiya-sdk/own-merch";
import * as Copies from "@shikanime-studio/sdk/copies";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { SortieLineSchema } from "@shikanime-studio/sorties-sdk/about";
import { createIsomorphicFn } from "@tanstack/react-start";
import { flow, Layer, Schema } from "effect";
import {
  family,
  setIdleTTL,
  swr,
  withReactivity,
} from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../lib/config";

/** Written in the app, so that its server stays out of what browsers load. */
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

const { Client, kept, runKept } = studioRpc(
  "reiya/Rpc",
  ReiyaRpcs,
  send,
  Layer.empty,
);

const cards = (name: string) =>
  Copies.device.of([name], Schema.Array(CardData));
/** What the loaders below read. */
export const categories = Copies.device.of(
  ["getCategories"],
  Schema.Array(Category),
);

/**
 * On the screen at once when its page is opened again, from memory for a while
 * and else from the device. It is then read again behind what is shown.
 */
const revalidated = flow(
  setIdleTTL(PAGE_POLICY.answersKeptFor),
  swr({ staleTime: PAGE_POLICY.listsNewFor }),
);

export const merchsAtom = revalidated(
  kept(cards("getMerchs"), (client) => client("getMerchs", undefined)),
);
export const artistsAtom = revalidated(
  kept(cards("getArtists"), (client) => client("getArtists", undefined)),
);
export const eventsAtom = revalidated(
  kept(cards("getEvents"), (client) => client("getEvents", undefined)),
);
export const charactersAtom = revalidated(
  kept(cards("getCharacters"), (client) => client("getCharacters", undefined)),
);
/**
 * Characters by name, also those that are not among the best known. Not kept:
 * the device would fill with what people once looked for.
 */
export const foundCharactersAtom = family((query: string) =>
  revalidated(
    Client.query("findCharacters", { words: query.slice(0, LONGEST_WORDS) }),
  ),
);
export const categoriesAtom = kept(categories, (client) =>
  client("getCategories", undefined),
);

/** Read again at once when someone comes back from Sorties. */
export const mySortiesAtom = family((slug: string) =>
  kept(
    Copies.device.of(["getMySorties", slug], Schema.Array(SortieLineSchema)),
    (client) => client("getMySorties", { slug }),
  ).pipe(
    setIdleTTL(PAGE_POLICY.answersKeptFor),
    swr({ staleTime: PAGE_POLICY.sortiesNewFor }),
  ),
);

/** What to read again once someone changed their merch. */
export const OwnMerchKeys = ["own-merch"];

/** The merch of who is signed in: what the device has, then the server. */
export const ownMerchAtom = kept(
  Copies.device.of(["getOwnMerch"], OwnMerch),
  (client) => client("getOwnMerch", undefined),
).pipe(withReactivity(OwnMerchKeys));

export const saveArtistAtom = Client.mutation("saveArtist");
export const addPictureAtom = Client.mutation("addPicture");
export const saveItemAtom = Client.mutation("saveItem");
export const removeItemAtom = Client.mutation("removeItem");
export const reportItemAtom = Client.mutation("reportItem");

/** What to read again once an admin settled something. */
export const ReportKeys = ["reports"];

/** Fails for who is no admin. */
export const reportedAtom = Client.query("getReported", undefined, {
  reactivityKeys: ReportKeys,
});
export const settleReportsAtom = Client.mutation("settleReports");

/** For loaders. */
export const getCategories = () =>
  runKept(categories, (client) => client("getCategories", undefined));

export const conventionCopy = (slug: string) =>
  Copies.device.of(["getConvention", slug], Schema.NullOr(Convention));
export const getConvention = (slug: string) =>
  runKept(conventionCopy(slug), (client) => client("getConvention", { slug }));

export const itemCopy = (id: string) =>
  Copies.device.of(["getItem", id], Schema.NullOr(Item));
export const getItem = (id: string) =>
  runKept(itemCopy(id), (client) => client("getItem", { id }));

export const artistCopy = (id: string) =>
  Copies.device.of(["getArtist", id], Schema.NullOr(Artist));
export const getArtist = (id: string) =>
  runKept(artistCopy(id), (client) => client("getArtist", { id }));
