import type {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import type { Common } from "@shikanime-studio/foundation/failure";
import type { PreviewFile } from "@shikanime-studio/preview";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { Entry, FileEntry, ReadError } from "@shikanime-studio/vfs";
import type { MessageKey } from "../../i18n/messages";
import * as Boxes from "@shikanime-studio/boites-sdk/boxes";
import * as Files from "@shikanime-studio/boites-sdk/files";
import {
  boitesAccess,
  boitesToken,
} from "@shikanime-studio/foundation/boites/access";
import { kindOf, mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { Vfs } from "@shikanime-studio/vfs";
import { Effect, Layer, Match, Order, Predicate, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { BOITES_SITE } from "../config";

/** Files that someone has in Boites, to send with a link. */

const options = { site: BOITES_SITE, token: boitesToken };

/** What asks Boites for the person who is signed in. */
export const boitesRuntime = Atom.runtime(
  Layer.merge(Files.layer(options), Boxes.layer(options)),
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
  boitesRuntime.atom(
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

/** A file of the device, or one that stays in Boites. */
export type ChosenFile = File | FileEntry;

export const isOfBoites = (file: ChosenFile): file is FileEntry =>
  "revision" in file;

/** Larger pictures are not read just to show them small. */
const LargestShown = 10 * 1024 * 1024;

/** The picture in a file of Boites, or null when it has none to show. */
const pictureAtom = Atom.family((file: FileEntry) =>
  boitesRuntime.atom(
    Effect.gen(function* () {
      const type = mediaTypeOf(file.name);
      if (kindOf(type) !== "image" || file.size > LargestShown) return null;
      const boites = yield* Vfs;
      const parts = yield* Stream.runCollect(boites.read(file.id));
      return new Blob([...parts], type ? { type } : {});
    }),
  ),
);

const nothing = new Blob();

const shownOf = (
  file: ChosenFile,
  picture: (file: FileEntry) => Blob | null,
): PreviewFile => {
  const { name, size } = file;
  if (!isOfBoites(file)) return { name, size, type: file.type, source: file };
  const source = picture(file);
  return source === null
    ? { name, size, type: "application/octet-stream", source: nothing }
    : { name, size, source };
};

/** How chosen files look before they are sent, each as soon as it is read. */
export const shownAtom = (files: readonly ChosenFile[]) =>
  Atom.make((get) =>
    files.map((file) =>
      shownOf(file, (one) =>
        AsyncResult.getOrElse(get(pictureAtom(one)), () => null),
      ),
    ),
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
