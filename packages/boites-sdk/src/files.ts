import type { Contents, NewContents, NewFile } from "@shikanime-studio/vfs";
import type { Upload } from "@shikanime-studio/vfs/server";
import type { BoxesOptions } from "./boxes";
import { Vfs } from "@shikanime-studio/vfs";
import {
  asReadError,
  inParts,
  ownBytes,
  PartSize,
  patiently,
  patientlyOnline,
  Root,
  unavailable,
} from "@shikanime-studio/vfs/server";
import { Effect, Exit, Layer, Stream } from "effect";
import * as Boxes from "./boxes";

/** Someone's files in Boites, as a place like every other. */

export interface FilesOptions extends BoxesOptions {
  /** The box that it is about, instead of someone's drive. */
  readonly box?: string;
}

/** An answer that makes no sense counts as none. */
const heard = <A, E, R>(request: Effect.Effect<A, E, R>) =>
  Effect.catchDefect(request, (defect) => Effect.fail(unavailable(defect)));
const again = <A, R>(request: Effect.Effect<A, unknown, R>) =>
  patiently(heard(request));
const once = <A, E, R>(request: Effect.Effect<A, E, R>) =>
  Effect.mapError(heard(request), asReadError);

const make = Effect.fnUntraced(function* (box: string) {
  const api = yield* Boxes.Boxes;

  const upload = <E>(what: Upload, { bytes }: Contents<E>) =>
    Effect.suspend(() => {
      const target = { box, id: crypto.randomUUID() };
      const send = Effect.gen(function* () {
        const begun = yield* again(api.begin({ ...target, what }));
        if (begun.kind === "done") return begun.file;
        const arrived = new Set(begun.arrived);
        yield* inParts(bytes, PartSize).pipe(
          Stream.zipWithIndex,
          Stream.mapEffect(
            ([bytes, part]) =>
              arrived.has(part)
                ? Effect.void
                : again(api.fill({ ...target, part, bytes })),
            { concurrency: begun.together },
          ),
          Stream.runDrain,
        );
        return yield* again(api.finish(target));
      });
      return Effect.onExit(send, (exit) =>
        Exit.isSuccess(exit)
          ? Effect.void
          : Effect.ignore(heard(api.cancel(target))),
      );
    });

  return Vfs.from({
    abilities: { isShared: true, isOffline: false, isGuarded: true },
    root: Root,
    list: (id) => once(api.list({ box, id })),
    stat: (id) => once(api.stat({ box, id })),
    read: (id, part) =>
      api.read({ box, id, ...part }).pipe(
        Stream.catchDefect((defect) => Stream.fail(unavailable(defect))),
        Stream.map(ownBytes),
        Stream.mapError(asReadError),
      ),
    create: <E>({ folder, name, size, bytes }: NewFile<E>) =>
      upload({ kind: "create", folder, name, size }, { size, bytes }),
    replace: <E>(id: string, { size, bytes, over }: NewContents<E>) =>
      upload(
        { kind: "replace", id, size, ...(over !== undefined && { over }) },
        { size, bytes },
      ),
    makeFolder: (folder, name) =>
      Effect.suspend(() =>
        patientlyOnline(
          heard(api.makeFolder({ box, id: crypto.randomUUID(), folder, name })),
        ),
      ),
    remove: (id) => once(api.remove({ box, id })),
  });
});

/** The files of someone who let the app keep them. */
export const layer = ({
  box = Boxes.DriveBox,
  ...options
}: FilesOptions): Layer.Layer<Vfs> =>
  Layer.effect(Vfs, make(box)).pipe(Layer.provide(Boxes.layer(options)));
