import type { SentPicture } from "@shikanime-studio/fade-sdk/shared-module";
import type { FileEntry, Vfs } from "@shikanime-studio/vfs";
import type { OwnEffect } from "../effects/own-effects";
import { MostSource } from "@shikanime-studio/effects";
import { SentPictureSchema } from "@shikanime-studio/fade-sdk/shared-module";
import { contentsOf } from "@shikanime-studio/vfs";
import { Effect, Option, Schema } from "effect";
import { OriginSchema } from "../effects/own-effects";
import { folderIn, Home, isOvertaken, PluginsFolder } from "./folders";

/**
 * Keeps the effects that someone added in their drive, one file each. What is
 * there is code, and perhaps not the code that was looked at here. So it is
 * only ever offered: an effect comes to this device, or changes on it, when
 * someone says so.
 */

type Drive = typeof Vfs.Service;

const Text = Schema.String.check(Schema.isMaxLength(MostSource));

const DriveEffectSchema = Schema.Struct({
  format: Schema.Literal(1),
  /** The same on all devices, and the name of the file. */
  key: Schema.String,
  addedAt: Schema.Finite,
  /** What it was called when it was sent, for who has not added it. */
  name: Schema.String.check(Schema.isMaxLength(200)),
  source: Text,
  origin: Schema.optionalKey(OriginSchema),
  /** What it draws with. The source only names them. */
  pictures: Schema.optionalKey(Schema.Array(SentPictureSchema)),
});
export type DriveEffect = typeof DriveEffectSchema.Type;

const Written = Schema.fromJsonString(DriveEffectSchema);
const readWritten = Schema.decodeUnknownOption(Written);

const Ending = ".json";
export const fileOf = (key: string): string => `${key}${Ending}`;

/** An effect as it goes to the drive, or nothing for one that is too long. */
export const writeEffect = (
  { key, addedAt, source, origin }: OwnEffect,
  name: string,
  pictures: readonly SentPicture[] = [],
): Option.Option<string> =>
  Schema.encodeOption(Written)({
    ...{ format: 1, key, addedAt, source, name: name.slice(0, 200) },
    ...(origin && { origin }),
    ...(pictures.length > 0 && { pictures }),
  });

/** Only a file that is called like its effect is one of ours. */
export const readEffect = (
  file: string,
  text: string,
): Option.Option<DriveEffect> =>
  Option.filter(readWritten(text), ({ key }) => fileOf(key) === file);

/** What is to be done about an effect that is on this device. */
export type Standing =
  /** Both sides have the same code. */
  | "same"
  /** It is new here, or changed only here. */
  | "send"
  /** It changed only on another device. */
  | "newer"
  /** It changed on both, so someone has to choose. */
  | "both";

/** `last` is the code that both sides had, the last time they had the same. */
export function standingOf(
  mine: string,
  last: string | undefined,
  theirs: string | undefined,
): Standing {
  if (mine === theirs) return "same";
  if (theirs === undefined || theirs === last) return "send";
  return mine === last ? "newer" : "both";
}

/** The code of another device, for an effect that is here too. */
export interface DriveChange {
  readonly theirs: DriveEffect;
  /** Whether taking it loses what was changed here. */
  readonly isBoth: boolean;
}

export interface DriveRound {
  /** Those that are not on this device. */
  readonly offers: readonly DriveEffect[];
  /** By the key of the effect. */
  readonly changes: ReadonlyMap<string, DriveChange>;
  /** The code that both sides have now, by the key of the effect. */
  readonly settled: ReadonlyMap<string, string>;
}

/** What was read of a file, so that it is not read again. */
export type ReadFiles = Map<
  string,
  { readonly revision: string; readonly effect: DriveEffect | null }
>;

const filesIn = Effect.fnUntraced(function* (
  drive: Drive,
  folder: string | undefined,
  read: ReadFiles,
) {
  const entries = folder === undefined ? [] : yield* drive.list(folder);
  const files = entries.filter(
    (entry): entry is FileEntry =>
      entry.kind === "file" && entry.name.endsWith(Ending),
  );
  const all = yield* Effect.forEach(
    files,
    Effect.fnUntraced(function* (entry: FileEntry) {
      const { id, name, revision } = entry;
      const before = read.get(id);
      if (before?.revision === revision) {
        return [name, { entry, effect: before.effect }] as const;
      }
      const file = yield* drive.file(id);
      const text = yield* Effect.promise(() => file.text());
      const effect = Option.getOrNull(readEffect(name, text));
      read.set(id, { revision, effect });
      return [name, { entry, effect }] as const;
    }),
    { concurrency: 4 },
  );
  return new Map(all);
});

const folderNamed = (drive: Drive, parent: string, name: string) =>
  Effect.map(drive.list(parent), (entries) =>
    entries.find((entry) => entry.kind === "folder" && entry.name === name),
  );

/** The folder with the effects, if there is one. Nothing is made to look. */
const findFolder = Effect.fnUntraced(function* (drive: Drive) {
  const home = yield* folderNamed(drive, drive.root, Home);
  if (!home) return undefined;
  const folder = yield* folderNamed(drive, home.id, PluginsFolder);
  return folder?.id;
});

const makeFolder = Effect.fnUntraced(function* (drive: Drive) {
  const home = yield* folderIn(drive, drive.root, Home);
  return yield* folderIn(drive, home, PluginsFolder);
});

/** The same effect of the marketplace, added on two devices, is one. */
function offersOf(
  own: readonly OwnEffect[],
  there: readonly DriveEffect[],
): readonly DriveEffect[] {
  const keys = new Set(own.map(({ key }) => key));
  const origins = new Set(own.map(({ origin }) => origin?.id));
  origins.delete(undefined);
  return [...there]
    .sort((a, b) => a.addedAt - b.addedAt || (a.key < b.key ? -1 : 1))
    .filter(({ key, origin }) => {
      if (keys.has(key) || (origin && origins.has(origin.id))) return false;
      if (origin) origins.add(origin.id);
      return true;
    });
}

/** Writes the file of an effect, over the one that was there if any. */
const put = Effect.fnUntraced(function* (
  drive: Drive,
  {
    key,
    text,
    over,
    found,
  }: {
    readonly key: string;
    readonly text: string;
    readonly over: FileEntry | undefined;
    /** The folder, if there is one already. */
    readonly found: string | undefined;
  },
) {
  const contents = contentsOf(new Blob([text]));
  if (over) {
    yield* drive.replace(over.id, { ...contents, over: over.revision });
    return;
  }
  const folder = found ?? (yield* makeFolder(drive));
  yield* drive.create({ folder, name: fileOf(key), ...contents });
});

/** This often in a row at most. The next round tries again. */
const Attempts = 5;

/**
 * Looks at what is in the drive and, if `isSent`, sends what changed only here.
 * It never writes over what this device has not seen.
 */
export const syncEffects = (
  drive: Drive,
  own: readonly OwnEffect[],
  {
    isSent,
    nameOf,
    picturesOf,
    read,
  }: {
    readonly isSent: boolean;
    readonly nameOf: (effect: OwnEffect) => string;
    /** What goes along with it. */
    readonly picturesOf: (
      effect: OwnEffect,
    ) => Effect.Effect<readonly SentPicture[]>;
    readonly read: ReadFiles;
  },
) =>
  Effect.gen(function* () {
    const found = yield* findFolder(drive);
    const files = yield* filesIn(drive, found, read);
    const changes = new Map<string, DriveChange>();
    const settled = new Map<string, string>();

    for (const effect of own) {
      const { key, source, inDrive } = effect;
      const file = files.get(fileOf(key));
      // Of a newer Fade, or damaged. It is not for this one to write over.
      if (file && !file.effect) continue;
      const theirs = file?.effect ?? undefined;
      const standing = standingOf(source, inDrive, theirs?.source);
      if (standing === "same") settled.set(key, source);
      else if (standing !== "send") {
        if (theirs) changes.set(key, { theirs, isBoth: standing === "both" });
      } else if (isSent) {
        const pictures = yield* picturesOf(effect);
        const text = writeEffect(effect, nameOf(effect), pictures);
        if (Option.isNone(text)) continue;
        yield* put(drive, { key, text: text.value, over: file?.entry, found });
        settled.set(key, source);
      }
    }
    const effects = [...files.values()].flatMap(({ effect }) => effect ?? []);
    const offers = offersOf(own, effects);
    return { offers, changes, settled } satisfies DriveRound;
  }).pipe(
    // Another device was first: look again at what it did.
    Effect.retry({ times: Attempts, while: isOvertaken }),
  );

/** Takes an effect out of the drive. Devices that have it keep it. */
export const removeEffect = Effect.fnUntraced(function* (
  drive: Drive,
  key: string,
) {
  const folder = yield* findFolder(drive);
  if (folder === undefined) return;
  const entries = yield* drive.list(folder);
  const file = entries.find(({ name }) => name === fileOf(key));
  if (file) yield* drive.remove(file.id);
});
