import type { SentPicture } from "@shikanime-studio/fade-sdk/shared-module";
import type { ReadError, WriteError } from "@shikanime-studio/vfs";
import type { FnContext } from "effect/reactivity/Atom";
import type { OwnEffect } from "../effects/own-effects";
import type { DriveChange, DriveEffect, ReadFiles } from "./drive-effects";
import { Effect, Stream } from "effect";
import { fn, keepAlive, make, withEquality } from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { picturesToSend } from "../effects/bring-pictures";
import { effectsLoaded, ownEffectsAtom } from "../effects/own-effect-atoms";
import { nameOf } from "../effects/own-effects";
import { effectActionAtom } from "../effects/write-effects";
import { sameItems } from "../same-items";
import { settingsAtom } from "../settings";
import { accessAtom, connectedDriveAtom } from "./drive-atoms";
import { removeEffect, standingOf, syncEffects } from "./drive-effects";

/** The effects of someone in their drive, and what is new there. */

interface EffectsInDrive {
  readonly offers: readonly DriveEffect[];
  readonly changes: ReadonlyMap<string, DriveChange>;
  /** Why the last look at the drive did not work. */
  readonly stopped: ReadError | WriteError | null;
  /** Whether it worked at least once. */
  readonly isRead: boolean;
}
const Nothing: EffectsInDrive = {
  ...{ offers: [], changes: new Map(), stopped: null, isRead: false },
};
const lastRoundAtom = keepAlive(make(Nothing));

/** What there is to add or to take now, also right after someone did. */
export const effectsInDriveAtom = make((get): EffectsInDrive => {
  const last = get(lastRoundAtom);
  const own = new Map(get(ownEffectsAtom).map((one) => [one.key, one]));
  return {
    ...last,
    offers: last.offers.filter(({ key }) => !own.has(key)),
    changes: new Map(
      [...last.changes].filter(([key, { theirs }]) => {
        const mine = own.get(key);
        if (!mine) return false;
        const standing = standingOf(mine.source, mine.inDrive, theirs.source);
        return standing === "newer" || standing === "both";
      }),
    ),
  };
});

export const isSentAtom = make(
  (get) => get(settingsAtom).effectsInDrive === true,
);

/** Another one when there is something to send or to choose. */
const textsAtom = make((get) =>
  get(ownEffectsAtom).flatMap(({ key, source, inDrive }) => [
    ...[key, source, inDrive ?? null],
  ]),
).pipe(withEquality(sameItems));

/** Whoever writes an effect pauses this long before it is sent. */
const RestDelay = "2 seconds";
/** For what other devices did. New effects are rare. */
const RoundDelay = "5 minutes";

const online = Stream.suspend(() => Stream.fromEventListener(window, "online"));

/** One that never was an effect names nothing yet. */
const picturesOf = ({ effect }: OwnEffect) =>
  (effect ? picturesToSend(effect) : Effect.succeed([])).pipe(
    // The code is worth more than nothing, and the picture may come later.
    Effect.tapError((error) => Effect.logWarning("No picture sent:", error)),
    Effect.orElseSucceed((): readonly SentPicture[] => []),
  );

/** Compares both sides for as long as something mounts this. */
export const driveEffectsAtom = make((get) => {
  const drive = get(connectedDriveAtom);
  const isSent = get(isSentAtom);
  if (drive?.isRenewed) get(accessAtom);
  const { registry } = get;
  const forget = Effect.sync(() => registry.set(lastRoundAtom, Nothing));
  if (!drive) return forget;

  return Effect.gen(function* () {
    yield* forget;
    yield* effectsLoaded(registry);
    const files = yield* drive.files;
    const read: ReadFiles = new Map();
    const round = Effect.gen(function* () {
      const { settled, ...found } = yield* syncEffects(
        files,
        registry.get(ownEffectsAtom),
        {
          ...{ isSent, read, picturesOf },
          nameOf: (effect) => nameOf(effect) ?? "",
        },
      );
      for (const [key, source] of settled)
        registry.set(effectActionAtom, { _tag: "seen", key, source });
      registry.set(lastRoundAtom, { ...found, stopped: null, isRead: true });
    }).pipe(
      Effect.catch((stopped) =>
        Effect.sync(() =>
          registry.update(lastRoundAtom, (last) => ({ ...last, stopped })),
        ),
      ),
    );
    for (;;) {
      const before = registry.get(textsAtom);
      yield* round;
      const changed = toStream(registry, textsAtom).pipe(
        Stream.filter((texts) => texts !== before),
        Stream.debounce(RestDelay),
        Stream.runHead,
      );
      yield* Effect.raceAllFirst([
        changed,
        Stream.runHead(online),
        Effect.sleep(RoundDelay),
      ]);
    }
  });
});

/** The same, on pages that show nothing of it. */
export const sendEffectsAtom = make((get) => {
  if (get(isSentAtom)) get(driveEffectsAtom);
});

/** Takes one out of the drive that is not on this device. */
export const removeOfferAtom = fn((key: string, get: FnContext) =>
  Effect.gen(function* () {
    const drive = get(connectedDriveAtom);
    if (!drive) return;
    yield* removeEffect(yield* drive.files, key);
    get.registry.update(lastRoundAtom, (last) => ({
      ...last,
      offers: last.offers.filter((offer) => offer.key !== key),
    }));
  }),
);
