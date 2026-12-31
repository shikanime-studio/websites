import {
  LinksRpcs,
  OwnPage,
  PublicPage,
} from "@shikanime-studio/links-sdk/contract";
import * as Copies from "@shikanime-studio/sdk/copies";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Layer, Schema } from "effect";
import { refreshOnWindowFocus, withReactivity } from "effect/reactivity/Atom";

/** Written in the app, so that its server stays out of what browsers load. */
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

const { Client, kept, runKept } = studioRpc(
  "links/Rpc",
  LinksRpcs,
  send,
  Layer.empty,
);

/** What to read again once the page is changed. */
export const PageKeys = ["page"];

/** The page of who is signed in: what the device has, then the server. */
export const ownPageAtom = kept(
  Copies.device.of(["getOwnPage"], OwnPage),
  (client) => client("getOwnPage", undefined),
).pipe(withReactivity(PageKeys), refreshOnWindowFocus);

export const setAboutAtom = Client.mutation("setAbout");
export const addLinkAtom = Client.mutation("addLink");
export const changeLinkAtom = Client.mutation("changeLink");
export const moveLinkAtom = Client.mutation("moveLink");
export const removeLinkAtom = Client.mutation("removeLink");

/** What the loader below reads. */
export const publicPageCopy = (handle: string) =>
  Copies.device.of(["getPage", handle], Schema.NullOr(PublicPage));

/** For loaders. */
export const getPage = (handle: string) =>
  runKept(publicPageCopy(handle), (client) => client("getPage", { handle }));
