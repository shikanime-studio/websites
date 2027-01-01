import type { Agreed } from "./kept-verdict";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Equal, Record, Schema } from "effect";
import { keepAlive, kvs, runtime, writable } from "effect/reactivity/Atom";

/**
 * Which modules someone syncs, and what this device and Boites both had of each
 * the last time that they had the same. Two people can share a browser, so it
 * is kept by person: nobody sends what another one syncs.
 */

const AgreedSchema = Schema.Struct({
  digest: Schema.optionalKey(Schema.String),
  since: Schema.optionalKey(Schema.Literals(["apart", "deleted"])),
});

const KeptSchema = Schema.Struct({
  /** Who was signed in last, for what is done while nobody is. */
  person: Schema.NullOr(Schema.String),
  of: Schema.Record(Schema.String, Schema.Record(Schema.String, AgreedSchema)),
});
type Kept = typeof KeptSchema.Type;

const keptAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-modules-kept",
    schema: KeptSchema,
    defaultValue: (): Kept => ({ person: null, of: {} }),
  }),
);

/** What someone syncs. */
export const agreedOf = ({ of }: Kept, person: string | null) =>
  new Map(Object.entries(person === null ? {} : (of[person] ?? {})));

export type AgreedChange =
  | { readonly _tag: "person"; readonly person: string }
  | ({ readonly _tag: "agree"; readonly key: string } & Agreed)
  | { readonly _tag: "forget"; readonly key: string }
  /** Someone syncs it, and it is to be sent. */
  | { readonly _tag: "sync"; readonly key: string }
  /** Someone stopped its sync here, or deleted it. */
  | { readonly _tag: "apart" | "deleted"; readonly key: string };

/** Each change is of who was signed in last. */
export function withAgreed(kept: Kept, change: AgreedChange): Kept {
  if (change._tag === "person") return { ...kept, person: change.person };
  const { person, of } = kept;
  if (person === null) return kept;
  const before: Readonly<Record<string, Agreed>> = of[person] ?? {};
  const { key } = change;
  const last = before[key];
  const all = (modules: Readonly<Record<string, Agreed>>): Kept => ({
    ...{ person, of: { ...of, [person]: modules } },
  });
  switch (change._tag) {
    case "agree": {
      const { _tag, key: _, ...agreed } = change;
      return last && Equal.equals(last, agreed)
        ? kept
        : all({ ...before, [key]: agreed });
    }
    case "sync":
      return last && !last.since
        ? kept
        : all({
            ...before,
            [key]: last?.digest === undefined ? {} : { digest: last.digest },
          });
    case "forget":
      return last ? all(Record.remove(before, key)) : kept;
    case "apart":
    case "deleted":
      if (!last) return kept;
      // Boites never had it.
      if (last.digest === undefined) return all(Record.remove(before, key));
      return all({ ...before, [key]: { ...last, since: change._tag } });
  }
}

/** Setting it changes one thing of it. */
export const agreedAtom = writable(
  (get) => get(keptAtom),
  (ctx, change: AgreedChange) => {
    const before = ctx.get(keptAtom);
    const now = withAgreed(before, change);
    if (now !== before) ctx.set(keptAtom, now);
  },
);
