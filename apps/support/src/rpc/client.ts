import type {
  SideType,
  TicketStateType,
  WhoseType,
} from "@shikanime-studio/support-sdk/contract";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { SupportRpcs } from "@shikanime-studio/support-sdk/contract";
import { createIsomorphicFn } from "@tanstack/react-start";
import { Layer } from "effect";
import { family, refreshOnWindowFocus } from "effect/reactivity/Atom";

/** Written in the app, so that its server stays out of what browsers load. */
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

const { Client } = studioRpc("support/Rpc", SupportRpcs, send, Layer.empty);

/** What to read again once a ticket is changed. */
export const TicketKeys = ["tickets"];
const read = { reactivityKeys: TicketKeys };

// None of these is kept on the device: it is what others wrote, with their
// addresses.

/** What who is signed in wrote. Read again when they come back to the page. */
export const ownTicketsAtom = Client.query(
  "listOwnTickets",
  undefined,
  read,
).pipe(refreshOnWindowFocus);

/** What everyone wrote, for helpers. */
export const ticketsAtom = family(
  (asked: { readonly state: TicketStateType; readonly whose: WhoseType }) =>
    Client.query("listTickets", asked, read).pipe(refreshOnWindowFocus),
);

export const ticketAtom = family(
  (asked: { readonly id: string; readonly as: SideType }) =>
    Client.query("getTicket", asked, read).pipe(refreshOnWindowFocus),
);

export const partAtom = Client.query("getPart", undefined);
export const helpersAtom = Client.query("listHelpers", undefined);

export const answerTicketAtom = Client.mutation("answerTicket");
export const settleTicketAtom = Client.mutation("settleTicket");
export const assignTicketAtom = Client.mutation("assignTicket");
