import type { Note, RecordOfFade } from "./record";
import { Option, Schema } from "effect";
import { emptyRecord, note } from "./record";
import { decodeTroubles, encodeTroubles } from "./trouble";

/**
 * Keeps the record of this tab. What went wrong is there after a reload too,
 * and so is what was running when a tab ended without a goodbye, as when a
 * phone runs out of memory.
 */
export interface Recorder {
  readonly record: () => RecordOfFade;
  readonly note: (next: Note) => void;
  /** Tells after each note, until the result is run. */
  readonly listen: (listener: () => void) => () => void;
  /** The tab is hidden or closed: if it ends now, that is no crash. */
  readonly rest: () => void;
}

export const TroublesKey = "fade-troubles";
export const RunningKey = "fade-running";

const Names = Schema.fromJsonString(Schema.Array(Schema.String));
const encodeNames = Schema.encodeSync(Names);

/** Storage can be full or blocked. Then a reload only forgets. */
function attempt<A>(run: () => A, otherwise: A): A {
  try {
    return run();
  } catch {
    return otherwise;
  }
}

/** What was running when the last page here ended, if it did not say so. */
function takeRunning(storage: Storage): readonly string[] {
  const stored = attempt(() => storage.getItem(RunningKey), null);
  attempt(() => storage.removeItem(RunningKey), undefined);
  return Option.getOrElse(Schema.decodeUnknownOption(Names)(stored), () => []);
}

const crashOf = (names: readonly string[], at: number): Note => ({
  _tag: "trouble",
  trouble: {
    ...{ at, times: 1, text: "Fade ended in the middle of its work" },
    // Names of requests, which are Fade's own.
    where: [...new Set(names)].join(", "),
  },
});

export function makeRecorder(storage: Storage, now: () => number): Recorder {
  const listeners = new Set<() => void>();
  let record: RecordOfFade = {
    ...emptyRecord,
    troubles: attempt(() => decodeTroubles(storage.getItem(TroublesKey)), []),
  };

  const keepRunning = () =>
    attempt(() => {
      const names = Array.from(record.running.values(), ({ name }) => name);
      if (names.length === 0) storage.removeItem(RunningKey);
      else storage.setItem(RunningKey, encodeNames(names));
    }, undefined);

  const add = (next: Note) => {
    const before = record;
    record = note(before, next);
    if (record.troubles !== before.troubles) {
      attempt(
        () => storage.setItem(TroublesKey, encodeTroubles(record.troubles)),
        undefined,
      );
    }
    if (record.running !== before.running) keepRunning();
    for (const listener of listeners) listener();
  };

  const crashed = takeRunning(storage);
  if (crashed.length > 0) add(crashOf(crashed, now()));

  return {
    record: () => record,
    note: add,
    listen: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    rest: () => {
      attempt(() => storage.removeItem(RunningKey), undefined);
    },
  };
}

let own: Recorder | undefined;

/** The one of this tab. Browser only. */
export const recorder = (): Recorder =>
  (own ??= makeRecorder(window.sessionStorage, Date.now));
