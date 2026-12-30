import type { Kind } from "./kinds";
import {
  artistsAtom,
  charactersAtom,
  eventsAtom,
  merchsAtom,
} from "../rpc/client";

/** Every card of a kind. */
export const kindAtoms = {
  merchs: merchsAtom,
  events: eventsAtom,
  artists: artistsAtom,
  characters: charactersAtom,
} satisfies Record<Kind, typeof merchsAtom>;
