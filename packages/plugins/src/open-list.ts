/* eslint-disable unicorn/throw-new-error -- these declare classes, nothing is thrown */
import type { Scope } from "effect";
import { Effect, Schema, Stream, SubscriptionRef } from "effect";
import { CurrentPlugin } from "./plugin";

/** One plugin added two entries with the same id. */
export class DuplicateEntry extends Schema.TaggedError<DuplicateEntry>()(
  "DuplicateEntry",
  {
    plugin: Schema.String,
    entry: Schema.String,
  },
) {}

/** A list that plugins add to, such as the panels or the tools of an app. */
export interface OpenList<Entry extends { readonly id: string }> {
  /** The entry leaves the list when the plugin that added it stops. */
  readonly add: (
    entry: Entry,
  ) => Effect.Effect<void, DuplicateEntry, CurrentPlugin | Scope.Scope>;
  readonly entries: Effect.Effect<ReadonlyArray<Entry>>;
  /** The entries now, then again after every change. */
  readonly changes: Stream.Stream<ReadonlyArray<Entry>>;
}

interface Added<Entry> {
  readonly plugin: string;
  readonly entry: Entry;
}

/** The same on every device, whatever its language. */
export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The entries in `order`, and by id where it says nothing. When two plugins
 * use one id, the plugin whose own id comes first is shown. Neither depends on
 * who was started first, so a list is the same on every device.
 */
export function makeOpenList<Entry extends { readonly id: string }>(
  order: (a: Entry, b: Entry) => number = () => 0,
): Effect.Effect<OpenList<Entry>> {
  function shown(all: ReadonlyArray<Added<Entry>>): ReadonlyArray<Entry> {
    const byId = new Map<string, Added<Entry>>();
    for (const added of all) {
      const other = byId.get(added.entry.id);
      if (!other || compareIds(added.plugin, other.plugin) < 0)
        byId.set(added.entry.id, added);
    }
    return Array.from(byId.values(), (added) => added.entry).sort(
      (a, b) => order(a, b) || compareIds(a.id, b.id),
    );
  }

  return Effect.map(
    SubscriptionRef.make<ReadonlyArray<Added<Entry>>>([]),
    (all) => ({
      add: Effect.fnUntraced(function* (entry: Entry) {
        const { id: plugin } = yield* CurrentPlugin;
        const added: Added<Entry> = { plugin, entry };
        yield* Effect.acquireRelease(
          Effect.gen(function* () {
            const isTaken = yield* SubscriptionRef.modify(all, (before) => {
              const taken = before.some(
                (other) =>
                  other.plugin === plugin && other.entry.id === entry.id,
              );
              return [taken, taken ? before : [...before, added]] as const;
            });
            if (isTaken)
              return yield* new DuplicateEntry({ plugin, entry: entry.id });
          }),
          () =>
            SubscriptionRef.update(all, (before) =>
              before.filter((other) => other !== added),
            ),
        );
      }),
      entries: Effect.map(SubscriptionRef.get(all), shown),
      changes: Stream.map(SubscriptionRef.changes(all), shown),
    }),
  );
}
