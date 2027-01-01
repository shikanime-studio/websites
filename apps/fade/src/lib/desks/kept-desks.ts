import type { Desk, Desks } from "./desk";
import { Option, Schema } from "effect";
import { attempt } from "../attempt";
import { persist, storage } from "../settings";
import { DeskSchema } from "./desk";

/**
 * The workspaces on this device. Each has a key of its own, so that a window of
 * Fade writes over none that another one changed.
 */

const Prefix = "fade-desk:";
const keyOf = (id: string) => `${Prefix}${id}`;
const readDesk = Schema.decodeUnknownOption(Schema.fromJsonString(DeskSchema));

export const isOfDesks = (key: string | null): boolean =>
  // No key at all: everything was cleared.
  key === null || key.startsWith(Prefix);

/** All that can be read. One of a newer Fade is left alone. */
export const readDesks = (): Desks =>
  attempt(() => {
    const store = storage();
    const keys = store ? Object.keys(store).filter(isOfDesks) : [];
    const desks = keys.flatMap((key) =>
      Option.toArray(readDesk(store?.getItem(key))),
    );
    return new Map(desks.map((desk) => [desk.id, desk]));
  }, new Map<string, Desk>());

export const keepDesk = (desk: Desk): void => persist(keyOf(desk.id), desk);

export const forgetDesk = (id: string): void =>
  attempt(() => storage()?.removeItem(keyOf(id)), undefined);
