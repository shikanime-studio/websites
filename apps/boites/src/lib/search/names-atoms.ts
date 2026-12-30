import type { Placed } from "@shikanime-studio/boites-sdk/boxes";
import { DriveBox } from "@shikanime-studio/boites-sdk/boxes";
import * as Copies from "@shikanime-studio/sdk/copies";
import { Effect, Layer, Option, Stream } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askBoites } from "../../rpc/client";
import { isUnavailable } from "../files/files-atoms";
import { FilesKey, WaitsKey } from "../files/files-outbox";
import { nearFiles } from "../files/near-files";
import { ownerOf } from "../files/owner";
import { catchUp, NamesSchema, NoNames } from "./names";

const runtime = Atom.runtime(Layer.empty);

/** The names that Boites has, as far as this device heard of them. */
const namesOf = (owner: string) => {
  // Of one person only: another one's changes are counted apart.
  const copy = Copies.device.of(["names", owner], NamesSchema);
  return Copies.deviceFirst({
    copy,
    ask: Effect.flatMap(copy.read, (kept) =>
      askBoites((server) =>
        catchUp(
          Option.getOrElse(kept, () => NoNames),
          (since) => server.changes({ box: DriveBox, since }),
        ),
      ),
    ),
    away: isUnavailable,
  });
};

/** All that someone has, with what still waits on this device. */
export const everythingAtom = runtime
  .atom((get) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const owner = yield* ownerOf(get);
        const { vfs, waiting } = yield* nearFiles(owner);
        const here = Effect.map(
          Effect.orElseSucceed(waiting, () => []),
          (all) =>
            all.map(({ folder, ...entry }): Placed => ({ folder, entry })),
        );
        return Stream.mapEffect(namesOf(owner), ({ placed }) =>
          Effect.map(here, (own) => ({
            root: vfs.root,
            placed: [...placed, ...own],
          })),
        );
      }),
    ),
  )
  .pipe(Atom.withReactivity([FilesKey, WaitsKey]));
