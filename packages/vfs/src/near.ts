import type { FileEntry } from "./entry";
import type { ReadError } from "./errors";
import type { Outbox } from "./outbox";
import type { Tiers } from "./tiers";
import type { Vfs as VfsService } from "./vfs";
import { Effect } from "effect";
import { copyName, makeCached } from "./cached";
import { erasePrivate, layerPrivate, privateNames } from "./directory";
import { makeOutbox } from "./outbox";
import { isOwnId, waitingIn } from "./outbox-journal";
import { makeRemembered } from "./remembered";
import { privateTier } from "./tiers";
import { browserTurn } from "./turns";
import { Vfs } from "./vfs";

type Place = typeof VfsService.Service;

/**
 * A drive with everything that is kept of it in this browser. What it is called
 * there is `name`: the drive, and whose it is, as two people can share a
 * browser.
 */

const Lists = "drive-lists-";
const Waits = "drive-outbox-";
const Copies = "drive-copies-";

/** Copies of files that go with the drive when it is forgotten. */
export const copiesTier = (name: string, room: number) =>
  privateTier(`${Copies}${name}`, room);

const outboxTurn = (name: string) => browserTurn(`${Waits}${name}`);

/** The browser's own storage of this name, or nothing when it has none. */
const privatePlace = (name: string) =>
  Effect.provide(Vfs, layerPrivate(name)).pipe(
    Effect.catch((error: ReadError) =>
      Effect.as(Effect.logWarning(`Nothing is kept in ${name}:`, error), null),
    ),
  );

export interface NearOptions {
  /** The drive itself. */
  readonly far: Place;
  readonly name: string;
  readonly tiers: Tiers;
  /** New files are there at once or not at all, and none waits. */
  readonly isDirect?: boolean;
}

export interface Near extends Outbox {
  /** What this device has of a file: one that waits, or a copy. */
  readonly held: (file: FileEntry) => Effect.Effect<File | null>;
  /** Removes the copy of a file. The drive still has it. */
  readonly letGo: (file: FileEntry) => Effect.Effect<void>;
}

/**
 * The files of a drive, from wherever they are nearest: in the tiers, and only
 * then in the drive. New files go the same way, so they are safe before the
 * drive has them. Open it once for a page, so that nothing is removed that
 * another part of it reads.
 */
export const openNear = Effect.fnUntraced(function* ({
  far,
  name,
  tiers,
  isDirect = false,
}: NearOptions) {
  const lists = yield* privatePlace(`${Lists}${name}`);
  const waits = isDirect ? null : yield* privatePlace(`${Waits}${name}`);
  const vfs = makeCached(lists ? makeRemembered(far, lists) : far, tiers);
  const outbox: Outbox = waits
    ? makeOutbox(vfs, waits, {
        journalTurn: outboxTurn(name),
        sendTurn: browserTurn(`${Waits}${name}-send`),
        listNow: far.list,
      })
    : {
        vfs,
        send: Effect.void,
        waiting: Effect.succeed([]),
        real: Effect.succeed((id) => id),
      };
  const realOf = (file: FileEntry) =>
    Effect.map(outbox.real, (real) => ({ ...file, id: real(file.id) }));
  return {
    ...outbox,
    letGo: (file) =>
      Effect.flatMap(realOf(file), (real) => tiers.drop(copyName(real))),
    held: Effect.fnUntraced(function* (file) {
      const real = yield* realOf(file);
      if (isOwnId(real.id)) {
        return yield* Effect.orElseSucceed(
          outbox.vfs.file(real.id),
          () => null,
        );
      }
      const copy = yield* tiers.find(copyName(real), file.size);
      const { name, modifiedAt: lastModified } = file;
      return copy && new File([copy], name, { lastModified });
    }),
  } satisfies Near;
});

const named = (kind: string) =>
  Effect.map(
    Effect.orElseSucceed(privateNames, () => []),
    (names) =>
      names.flatMap((name) =>
        name.startsWith(kind) ? [name.slice(kind.length)] : [],
      ),
  );

/** What waits for each drive that was opened here, without opening it. */
export const waitingHere = Effect.gen(function* () {
  const found = yield* Effect.forEach(yield* named(Waits), (name) =>
    Effect.provide(Vfs, layerPrivate(`${Waits}${name}`)).pipe(
      Effect.flatMap((near) => waitingIn(near, outboxTurn(name))),
      Effect.orElseSucceed(() => []),
      Effect.map((waiting) => ({ name, waiting })),
    ),
  );
  return found.filter(({ waiting }) => waiting.length > 0);
});

const forget = (kind: string, isWanted: (name: string) => boolean) =>
  Effect.flatMap(named(kind), (names) =>
    Effect.forEach(
      names.filter(isWanted),
      (name) => Effect.ignore(outboxTurn(name)(erasePrivate(`${kind}${name}`))),
      { discard: true },
    ),
  );

/** Forgets what was read of these drives. What waits for them stays. */
export const forgetRead = (isWanted: (name: string) => boolean) =>
  Effect.andThen(forget(Lists, isWanted), forget(Copies, isWanted));

/** Gives up what waits for these drives. */
export const forgetWaiting = (isWanted: (name: string) => boolean) =>
  forget(Waits, isWanted);
