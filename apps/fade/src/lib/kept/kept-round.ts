import type { Vfs } from "@shikanime-studio/vfs";
import type { KeptModule } from "./kept-file";
import type { ReadFiles, There } from "./kept-files";
import type { Agreed, Gone, Verdict } from "./kept-verdict";
import { Effect, Option } from "effect";
import { PAGE_POLICY } from "../config";
import { isOvertaken } from "../drive/folders";
import { fileOf, gone, originOf, writeKept } from "./kept-file";
import { digestOf, filesIn, findFolder, writeFile } from "./kept-files";
import { verdictOn } from "./kept-verdict";

/** One comparison of the modules of this device with those in Boites. */

type Files = typeof Vfs.Service;

/** A module of this device. */
export interface Mine {
  readonly module: KeptModule;
  /** With what its file also needs, such as its pictures. */
  readonly whole: Effect.Effect<KeptModule>;
}

/** What another device made of a module. */
export interface Theirs {
  readonly module: KeptModule;
  readonly digest: string;
  /** What this device had in its place, if anything. */
  readonly over: string | undefined;
}

/** What is left to do on this device. */
export type Step = { readonly key: string } & (
  | { readonly _tag: "agree"; readonly digest: string }
  | ({ readonly _tag: "take" } & Theirs)
  | ({ readonly _tag: "choose" } & Theirs)
  | { readonly _tag: "delete"; readonly over: string }
  | { readonly _tag: "forget" }
  /** Boites has it no more, as was asked here. */
  | { readonly _tag: "gone" }
);

interface RoundOptions {
  readonly mine: readonly Mine[];
  /** Those to sync, by the key of the module. */
  readonly agreed: ReadonlyMap<string, Agreed>;
  readonly read: ReadFiles;
}

/** What both sides have of one module. */
interface Case {
  readonly key: string;
  readonly mine: Mine | undefined;
  readonly here: string | undefined;
  readonly there: There | undefined;
  /** What is there, when that is a module. */
  readonly module: KeptModule | undefined;
  readonly verdict: Verdict;
}

const goneOf = (found: KeptModule | Gone | undefined) =>
  typeof found === "string" ? found : undefined;

const caseOf = Effect.fnUntraced(function* (
  key: string,
  mine: Mine | undefined,
  there: There | undefined,
  last: Agreed | undefined,
) {
  const here = mine && (yield* digestOf(mine.module));
  const found = there?.module ?? undefined;
  const module = typeof found === "object" ? found : undefined;
  const side = there && module ? { digest: there.digest } : goneOf(found);
  const verdict = verdictOn({ here, last, there: side });
  return { key, mine, here, there, module, verdict } satisfies Case;
});

/** Without those that this Fade can't read. */
const casesOf = (
  found: ReadonlyMap<string, There>,
  { mine, agreed }: RoundOptions,
) => {
  const own = new Map(mine.map((one) => [one.module.key, one]));
  const theirs = [...found.values()].flatMap(({ module }) =>
    module !== null && typeof module === "object" ? [module.key] : [],
  );
  const keys = new Set([...own.keys(), ...agreed.keys(), ...theirs]);
  return Effect.forEach(
    [...keys].filter((key) => found.get(fileOf(key))?.module !== null),
    (key) => caseOf(key, own.get(key), found.get(fileOf(key)), agreed.get(key)),
  );
};

const addedAt = ({ module }: Case): number =>
  module?.kind === "effect" ? module.addedAt : 0;

/**
 * Two devices can add the same one of the marketplace, and each sends its own.
 * They are one: the first is taken, and deleting it deletes all of them.
 */
function asOne(cases: readonly Case[]): readonly Case[] {
  const same = (one: KeptModule) => `${one.kind} ${originOf(one)}`;
  const named = (modules: readonly (KeptModule | undefined)[]) =>
    new Set(
      modules.flatMap((one) =>
        one && originOf(one) !== undefined ? [same(one)] : [],
      ),
    );
  const here = named(cases.map(({ mine }) => mine?.module));
  const deleted = named(
    cases
      .filter(({ verdict }) => verdict === "delete there")
      .map(({ module }) => module),
  );
  return [...cases]
    .sort((a, b) => addedAt(a) - addedAt(b) || (a.key < b.key ? -1 : 1))
    .flatMap((one): readonly Case[] => {
      const { mine, module, verdict } = one;
      if (mine || !module || verdict !== "take") return [one];
      if (originOf(module) === undefined) return [one];
      if (deleted.has(same(module)))
        return [{ ...one, verdict: "delete there" }];
      if (here.has(same(module))) return [];
      here.add(same(module));
      return [one];
    });
}

/** Does what is to be done there, and answers with what is left to do here. */
const settle = Effect.fnUntraced(function* (
  files: Files,
  folder: string | undefined,
  { key, mine, here, there, module, verdict }: Case,
): Effect.fn.Return<Step | undefined, WriteFailure> {
  switch (verdict) {
    case "same":
      return here === undefined
        ? undefined
        : { _tag: "agree", key, digest: here };
    case "send": {
      const text = mine ? writeKept(yield* mine.whole) : Option.none();
      if (here === undefined || Option.isNone(text)) return undefined;
      yield* writeFile(files, folder, { key, text: text.value, there });
      return { _tag: "agree", key, digest: here };
    }
    case "take":
    case "choose":
      return module && there
        ? { _tag: verdict, key, module, digest: there.digest, over: here }
        : undefined;
    case "delete there":
    case "part there": {
      const kind = verdict === "part there" ? "apart" : "deleted";
      const text = writeKept(gone(key, kind));
      if (Option.isSome(text))
        yield* writeFile(files, folder, { key, text: text.value, there });
      return { _tag: "gone", key };
    }
    case "leave":
      return undefined;
    case "delete here":
      return here === undefined
        ? undefined
        : { _tag: "delete", key, over: here };
    case "forget":
      return { _tag: "forget", key };
  }
});
type WriteFailure = Effect.Error<ReturnType<typeof writeFile>>;

/**
 * Sends what is to be synced to Boites, and tells what is new there. It never
 * writes over what this device has not seen.
 */
export const keepRound = (files: Files, options: RoundOptions) =>
  Effect.gen(function* () {
    const folder = yield* findFolder(files);
    const found = yield* filesIn(files, folder, options.read);
    const cases = asOne(yield* casesOf(found, options));
    const steps = yield* Effect.forEach(cases, (one) =>
      settle(files, folder, one),
    );
    return steps.filter((step) => step !== undefined);
  }).pipe(
    // Another device was first: look again at what it did.
    Effect.retry({ times: PAGE_POLICY.effort.overtaken, while: isOvertaken }),
  );
