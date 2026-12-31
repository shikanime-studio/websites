import type { LivePerson } from "@shikanime-studio/sorties-sdk/live";
import { Data } from "effect";

/** Whether this device shares, and why it does not when it was asked to. */
export type Sharing = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Off: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  On: {};
  /** The browser won't tell where it is. */
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Denied: {};
  /** Who shares is not on the sortie, or no longer. */
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Refused: {};
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Sharing = Data.taggedEnum<Sharing>();

/** Whether what is shown is what the server knows. */
export type Link = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Opening: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Live: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Lost: {};
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Link = Data.taggedEnum<Link>();

/** What a page knows of who is where. */
export interface Watching {
  readonly sharing: Sharing;
  readonly link: Link;
  readonly people: readonly LivePerson[];
  /** Whether a position was shared before, which the server may still show. */
  readonly hasShared: boolean;
}

export const initial: Watching = {
  sharing: Sharing.Off(),
  link: Link.Opening(),
  people: [],
  hasShared: false,
};

export type WatchingEvent = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Start: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Stop: {};
  /** The browser or the server would not have it. */
  Unshare: { readonly why: Sharing };
  /** This device was found, and its position goes to the others. */
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Locate: {};
  Meet: { readonly people: readonly LivePerson[] };
  Connect: { readonly link: Link };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const WatchingEvent = Data.taggedEnum<WatchingEvent>();

/** Every event leads to a state, from every state. */
export const next = (state: Watching, event: WatchingEvent): Watching =>
  WatchingEvent.$match(event, {
    Start: () => ({ ...state, sharing: Sharing.On() }),
    Stop: () => ({
      ...state,
      sharing: Sharing.Off(),
      // At once, and not when the server says so.
      people: state.people.filter(({ whose }) => whose !== "mine"),
    }),
    Unshare: ({ why }) => ({ ...state, sharing: why }),
    Locate: () => ({ ...state, hasShared: true }),
    Meet: ({ people }) => ({ ...state, people }),
    Connect: ({ link }) => ({ ...state, link }),
  });
