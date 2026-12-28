import { copies, deviceFirst } from "@shikanime-studio/app/kept";
import { contentsOf, EntrySchema, freeName, Vfs } from "@shikanime-studio/vfs";
import {
  driveUsage,
  layerDrive,
  projectFolders,
  ProjectFolderSchema,
  UsageSchema,
} from "@shikanime-studio/vfs/drive";
import { Effect, Schema } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askLink } from "./drive-link";

/**
 * What the drive page shows, of someone's own drive or of the folder of a
 * project. It only knows the `Vfs`, so another place could take theirs.
 */

/** What changes with every write. */
const Contents = ["drive"];

/** Any other failure is an answer: a refusal, or a folder that is gone. */
const isUnavailable = ({ _tag }: { readonly _tag: string }) =>
  _tag === "Unavailable";

const FolderSchema = Schema.Struct({
  entries: Schema.Array(EntrySchema),
  /** From the top to this one. */
  path: Schema.Array(EntrySchema),
});
export type Folder = typeof FolderSchema.Type;

const byName = new Intl.Collator(undefined, { numeric: true });

export interface Adding {
  readonly name: string;
  readonly done: number;
  readonly total: number;
}

/** Copies files behind a new link, and gives its address. */
export const linkAtom = Atom.fn((files: readonly string[]) => askLink(files));

/** The folders of someone's projects, or `NotConnected` until they allow it. */
export const projectsAtom = Atom.make(
  deviceFirst({
    copy: copies.of(["projects"], Schema.Array(ProjectFolderSchema)),
    ask: projectFolders(),
    away: isUnavailable,
  }),
).pipe(Atom.withReactivity(["projects"]));

const readFolder = Effect.fnUntraced(function* (path: string) {
  const vfs = yield* Vfs;
  const ids = path.split("/").filter((id) => id !== "");
  const [entries, folders] = yield* Effect.all(
    [
      vfs.list(ids.at(-1) ?? vfs.root),
      Effect.forEach(ids, vfs.stat, { concurrency: "unbounded" }),
    ],
    { concurrency: "unbounded" },
  );
  return {
    entries: [...entries].sort((a, b) => byName.compare(a.name, b.name)),
    path: folders,
  } satisfies Folder;
});

function atomsOf(project: string | null) {
  const options = project === null ? {} : { project };
  const drive = Atom.runtime(layerDrive(options));
  /** Part of the name of every copy, so that no place shows another's. */
  const place = project === null ? [] : [project];

  /** Fails with `Denied` for who has no drive. */
  const usage = Atom.make(
    deviceFirst({
      copy: copies.of(["usage", ...place], UsageSchema),
      ask: driveUsage(options),
      away: isUnavailable,
    }),
  ).pipe(Atom.withReactivity(Contents));

  /** By the ids on the way to the folder, with `/` between. */
  const folder = Atom.family((path: string) =>
    drive
      .atom(
        deviceFirst({
          copy: copies.of(["folder", path, ...place], FolderSchema),
          ask: readFolder(path),
          away: isUnavailable,
        }),
      )
      .pipe(Atom.withReactivity(Contents)),
  );

  /** The file on its way, while there is one. */
  const adding = Atom.make<Adding | null>(null).pipe(Atom.keepAlive);

  /** Puts files in a folder, one after the other. The first failure stops it. */
  const addFiles = drive
    .fn(
      Effect.fnUntraced(
        function* (
          {
            folder,
            files,
          }: { folder: string | undefined; files: readonly File[] },
          get: Atom.FnContext,
        ) {
          const vfs = yield* Vfs;
          const id = folder ?? vfs.root;
          const names = new Set((yield* vfs.list(id)).map(({ name }) => name));
          for (const [done, file] of files.entries()) {
            get.set(adding, { name: file.name, done, total: files.length });
            const name = freeName(file.name, names);
            yield* vfs.create({ folder: id, name, ...contentsOf(file) });
            names.add(name);
          }
        },
        (effect, _, get) =>
          Effect.ensuring(
            effect,
            Effect.sync(() => get.set(adding, null)),
          ),
      ),
      { reactivityKeys: Contents },
    )
    // Leaving the folder does not stop an upload.
    .pipe(Atom.keepAlive);

  const makeFolder = drive.fn(
    Effect.fnUntraced(function* (made: {
      folder: string | undefined;
      name: string;
    }) {
      const vfs = yield* Vfs;
      return yield* vfs.makeFolder(made.folder ?? vfs.root, made.name);
    }),
    { reactivityKeys: Contents },
  );

  const remove = drive.fn(
    (id: string) => Effect.flatMap(Vfs, (vfs) => vfs.remove(id)),
    { reactivityKeys: Contents },
  );

  return { usage, folder, adding, addFiles, makeFolder, remove };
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
