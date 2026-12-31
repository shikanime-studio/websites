import type {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/boites/contract";
import type { Common } from "@shikanime-studio/foundation/failure";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { Entry, FileEntry, ReadError } from "@shikanime-studio/vfs";
import type { MessageKey } from "../../i18n/messages";
import * as Files from "@shikanime-studio/boites-sdk/files";
import {
  boitesAccess,
  boitesToken,
} from "@shikanime-studio/foundation/boites/access";
import { Vfs } from "@shikanime-studio/vfs";
import { Effect, Match, Order, Predicate, Stream } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { BOITES_SITE } from "../config";

/** Files that someone has in Boites, to send with a link. */

const runtime = Atom.runtime(
  Files.layer({ site: BOITES_SITE, token: boitesToken }),
);

/** The top of the files, in the address of the page. */
export const Top = "all";

/** The ids of the folders on the way to the open one. */
export const foldersIn = (way: string): readonly string[] =>
  way === Top ? [] : way.split("/").filter((id) => id !== "");

export const wayTo = (folders: readonly string[]): string =>
  folders.length === 0 ? Top : folders.join("/");

const byName = Order.combine(
  Order.mapInput(Order.Boolean, ({ kind }: Entry) => kind === "file"),
  Order.make<Entry>((one, other) =>
    Order.Number(one.name.localeCompare(other.name), 0),
  ),
);

/** What is in a folder, the folders first, and what it is called. */
export const folderAtom = Atom.family((way: string) =>
  runtime.atom(
    Effect.gen(function* () {
      // Or it can't be told from files that Boites refuses to show.
      yield* boitesAccess;
      const boites = yield* Vfs;
      const folder = foldersIn(way).at(-1);
      const [opened, entries] = yield* Effect.all(
        [
          folder === undefined ? Effect.succeed(null) : boites.stat(folder),
          boites.list(folder ?? boites.root),
        ],
        { concurrency: "unbounded" },
      );
      return {
        name: opened?.name ?? null,
        entries: [...entries].sort(byName),
      };
    }),
  ),
);

/** Brings files here, as if they were chosen on the device. */
export const fetchFilesAtom = runtime.fn((files: readonly FileEntry[]) =>
  Effect.gen(function* () {
    const boites = yield* Vfs;
    return yield* Effect.forEach(
      files,
      ({ id, name, modifiedAt }) =>
        Effect.map(
          Stream.runCollect(boites.read(id)),
          (parts) => new File([...parts], name, { lastModified: modifiedAt }),
        ),
      { concurrency: 3 },
    );
  }),
);

/** Why files of Boites are not there, besides what any call can meet. */
export type PickFailure = AccountsAway | AppAway | NotAllowed | ReadError;

/** Whether it helps to give the permission, again or for the first time. */
export const isUnallowed = (error: PickFailure | Common): boolean =>
  Predicate.isTagged(error, "NotAllowed") ||
  Predicate.isTagged(error, "Denied");

export const pickFailureWords = Match.typeTags<PickFailure, MessageKey>()({
  AccountsAway: () => "pick.unanswered",
  AppAway: () => "pick.unanswered",
  Denied: () => "pick.notAllowed",
  NotAllowed: () => "pick.notAllowed",
  NotFound: () => "pick.gone",
  Unavailable: () => "pick.away",
});
