import type { Near } from "@shikanime-studio/vfs";
import * as Copies from "@shikanime-studio/sdk/copies";
import { NaturalOrder } from "@shikanime-studio/std";
import {
  contentsOf,
  Denied,
  FileSchema,
  FolderSchema,
  freeName,
  NotFound,
  Unavailable,
} from "@shikanime-studio/vfs";
import {
  driveUsage,
  projectFolders,
  ProjectFolderSchema,
  UsageSchema,
} from "@shikanime-studio/vfs/drive";
import { Effect, Layer, Order, Schema } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { session } from "../auth-client";
import { askLink } from "./drive-link";
import {
  DriveContents,
  driveOutbox,
  DriveWaits,
  forgetProblem,
} from "./drive-outbox";
import { forgetDrive, nearDrive } from "./near-drive";

/**
 * What the drive page shows, of someone's own drive or of the folder of a
 * project. It only knows the `Vfs`, so another place could take theirs.
 */

/** What changes with every write. */
const Contents = [DriveContents, DriveWaits];
/** What changes with the copies that are kept here. */
const CopiesKey = "drive-copies";

/** Any other failure is an answer: a refusal, or a folder that is gone. */
const isUnavailable = ({ _tag }: { readonly _tag: string }) =>
  _tag === "Unavailable";

/** A file of a folder. One that waits is only on this device. */
const ShownFileSchema = Schema.Struct({
  ...FileSchema.fields,
  /** What the drive calls it, when that is not its id: it waited here before. */
  there: Schema.optional(Schema.String),
});
export type ShownFile = typeof ShownFileSchema.Type;

const FolderContentsSchema = Schema.Struct({
  entries: Schema.Array(Schema.Union([ShownFileSchema, FolderSchema])),
  /** From the top to this one. */
  path: Schema.Array(FolderSchema),
});
export type Folder = typeof FolderContentsSchema.Type;

const runtime = Atom.runtime(Layer.empty);
const byName = Order.mapInput(
  NaturalOrder.natural,
  ({ name }: { readonly name: string }) => name,
);

export interface Adding {
  readonly name: string;
  readonly done: number;
  readonly total: number;
}

/** Copies files behind a new link, and gives its address. */
export const linkAtom = Atom.fn((files: readonly string[]) => askLink(files));

/** The folders of someone's projects, or `NotConnected` until they allow it. */
export const projectsAtom = Atom.make(
  Copies.deviceFirst({
    copy: Copies.device.of(["projects"], Schema.Array(ProjectFolderSchema)),
    ask: projectFolders(),
    away: isUnavailable,
  }),
).pipe(Atom.withReactivity(["projects"]));

/** Who is signed in. It stays the same while the server confirms it. */
const ownerAtom = Atom.make((get) => {
  const user = get(session.userAtom);
  if (AsyncResult.isInitial(user)) return undefined;
  return AsyncResult.isFailure(user) ? "" : (user.value?.id ?? null);
});

/** Whose drive a page asks for, once that is known. */
const ownerOf = (
  owner: string | null | undefined,
): Effect.Effect<string, Denied | Unavailable> => {
  if (owner === undefined) return Effect.never;
  if (owner === null) return Effect.fail(new Denied());
  return owner === ""
    ? Effect.fail(new Unavailable({ message: "Nobody is known here" }))
    : Effect.succeed(owner);
};

/** Each folder is looked for in the one before, so that all are remembered. */
const readFolder = Effect.fnUntraced(function* (
  { vfs, real: realIds }: Near,
  path: string,
) {
  const ids = path.split("/").filter((id) => id !== "");
  const lists = yield* Effect.forEach([vfs.root, ...ids], vfs.list, {
    concurrency: "unbounded",
  });
  const real = yield* realIds;
  const folders = yield* Effect.forEach(ids, (id, level) => {
    const found = lists[level]?.find((entry) => real(entry.id) === real(id));
    return found?.kind === "folder"
      ? Effect.succeed(found)
      : Effect.fail(new NotFound({ id }));
  });
  const entries = (lists.at(-1) ?? []).map((entry) => {
    const there = real(entry.id);
    return entry.kind === "file" && there !== entry.id
      ? { ...entry, there }
      : entry;
  });
  return {
    entries: entries.sort(byName),
    path: folders,
  } satisfies Folder;
});

/** There is no room for a copy, or this browser keeps none. */
export class NoRoomHere extends Schema.TaggedError<NoRoomHere>()(
  "NoRoomHere",
  {},
) {}

function atomsOf(project: string | null) {
  const options = project === null ? {} : { project };
  /** Part of the name of every copy, so that no place shows another's. */
  const place = project === null ? [] : [project];

  const near = (get: Atom.AtomContext) =>
    Effect.flatMap(ownerOf(get(ownerAtom)), (owner) =>
      nearDrive(owner, project),
    );

  /** Fails with `Denied` for who has no drive. */
  const usage = Atom.make(
    Copies.deviceFirst({
      copy: Copies.device.of(["usage", ...place], UsageSchema),
      ask: driveUsage(options),
      away: isUnavailable,
    }),
  ).pipe(Atom.withReactivity(Contents));

  /** By the ids on the way to the folder, with `/` between. */
  const folder = Atom.family((path: string) =>
    runtime
      .atom((get) => {
        const owner = get(ownerAtom);
        return Copies.deviceFirst({
          copy: Copies.device.of(
            ["folder", path, ...place],
            FolderContentsSchema,
          ),
          ask: near(get).pipe(
            Effect.flatMap((drive) => readFolder(drive, path)),
            Effect.tapError((error) =>
              error._tag === "Denied" && owner
                ? forgetDrive(owner, project)
                : Effect.void,
            ),
          ),
          away: isUnavailable,
        });
      })
      .pipe(Atom.withReactivity(Contents)),
  );

  /** The files of a folder that this device has, by their ids. */
  const held = Atom.family((path: string) =>
    runtime
      .atom((get) =>
        Effect.gen(function* () {
          const { entries } = yield* get.result(folder(path));
          const drive = yield* near(get);
          const found = yield* Effect.forEach(
            entries.filter((entry) => entry.kind === "file"),
            (entry) =>
              Effect.map(drive.held(entry), (file) =>
                file ? [[entry.id, file] as const] : [],
              ),
          );
          return new Map(found.flat());
        }),
      )
      .pipe(Atom.withReactivity([CopiesKey])),
  );

  /** The file on its way, while there is one. */
  const adding = Atom.make<Adding | null>(null).pipe(Atom.keepAlive);

  /** The drive of who is signed in, and who that is. */
  const mine = Effect.fnUntraced(function* (get: Atom.FnContext) {
    const owner = yield* ownerOf(get(ownerAtom));
    return { owner, ...(yield* nearDrive(owner, project)) };
  });

  /**
   * Puts files in a folder. They are on this device first, and are sent from
   * there. The first failure stops it.
   */
  const addFiles = runtime
    .fn(
      Effect.fnUntraced(
        function* (
          {
            folder,
            files,
          }: { folder: string | undefined; files: readonly File[] },
          get: Atom.FnContext,
        ) {
          const { owner, vfs } = yield* mine(get);
          const id = folder ?? vfs.root;
          const names = new Set((yield* vfs.list(id)).map(({ name }) => name));
          for (const [done, file] of files.entries()) {
            get.set(adding, { name: file.name, done, total: files.length });
            const name = freeName(file.name, names);
            yield* vfs.create({ folder: id, name, ...contentsOf(file) });
            names.add(name);
          }
          yield* forgetProblem(owner, project);
          get.set(driveOutbox.sendAtom, owner);
        },
        (effect, _, get) =>
          Effect.ensuring(
            effect,
            Effect.sync(() => get.set(adding, null)),
          ),
      ),
      { reactivityKeys: Contents },
    )
    // Leaving the folder does not stop it.
    .pipe(Atom.keepAlive);

  const makeFolder = runtime.fn(
    Effect.fnUntraced(function* (
      made: { folder: string | undefined; name: string },
      get: Atom.FnContext,
    ) {
      const { vfs } = yield* mine(get);
      return yield* vfs.makeFolder(made.folder ?? vfs.root, made.name);
    }),
    { reactivityKeys: Contents },
  );

  const remove = runtime.fn(
    (id: string, get) => Effect.flatMap(mine(get), ({ vfs }) => vfs.remove(id)),
    { reactivityKeys: Contents },
  );

  /** Keeps a copy of a file here, to open it without a connection. */
  const keep = runtime
    .fn(
      Effect.fnUntraced(function* (file: ShownFile, get: Atom.FnContext) {
        const drive = yield* mine(get);
        yield* drive.vfs.file(file.id);
        if (!(yield* drive.held(file))) return yield* new NoRoomHere();
      }),
      { reactivityKeys: [CopiesKey], concurrent: true },
    )
    .pipe(Atom.keepAlive);

  const letGo = runtime.fn(
    (file: ShownFile, get) =>
      Effect.flatMap(mine(get), (drive) => drive.letGo(file)),
    { reactivityKeys: [CopiesKey] },
  );

  return {
    ...{ usage, folder, held, adding },
    ...{ addFiles, makeFolder, remove, keep, letGo },
  };
}

export type DriveAtoms = ReturnType<typeof atomsOf>;

const kept = new Map<string | null, DriveAtoms>();
/** Of the folder of a project, or of the own drive. Always the same ones. */
export function driveAtoms(project: string | null): DriveAtoms {
  const known = kept.get(project);
  if (known) return known;
  const made = atomsOf(project);
  kept.set(project, made);
  return made;
}

/** Tells who has a drive. */
export const usageAtom = driveAtoms(null).usage;
