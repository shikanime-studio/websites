// @vitest-environment node
import type { KeptModule } from "./kept-file";
import type { ReadFiles } from "./kept-files";
import type { Mine, Step } from "./kept-round";
import type { Agreed } from "./kept-verdict";
import { contentsOf, makeMemory } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { saidBy } from "./kept-file";
import { keepRound } from "./kept-round";

const { runPromise } = Effect;
type Files = Effect.Success<typeof makeMemory>;

const key = fc.constantFrom("a", "b", "c");
const source = fc.string({ maxLength: 4 });

const effect = (key: string, source: string, origin?: string): KeptModule => ({
  ...{ format: 1, kind: "effect", key, addedAt: 0, source },
  ...(origin !== undefined && { origin: { id: origin, source } }),
});

/** One computer or phone, with the modules that someone added to it. */
function device() {
  const modules = new Map<string, KeptModule>();
  const agreed = new Map<string, Agreed>();
  const read: ReadFiles = new Map();
  const mine = (): readonly Mine[] =>
    Array.from(modules.values(), (module) => ({
      ...{ module, whole: Effect.succeed(module) },
    }));
  const apply = (step: Step) => {
    const { key } = step;
    if (step._tag === "agree") agreed.set(key, { digest: step.digest });
    else if (step._tag === "forget" || step._tag === "gone") agreed.delete(key);
    else if (step._tag === "delete") {
      modules.delete(key);
      agreed.delete(key);
    } else {
      // Whoever has to choose takes what is there.
      modules.set(key, step.module);
      agreed.set(key, { digest: step.digest });
    }
  };
  const addHere = (module: KeptModule) => modules.set(module.key, module);
  const want = (key: string) => {
    const digest = agreed.get(key)?.digest;
    agreed.set(key, digest === undefined ? {} : { digest });
  };
  const say = (key: string, since: "apart" | "deleted") => {
    const digest = agreed.get(key)?.digest;
    if (digest === undefined) agreed.delete(key);
    else agreed.set(key, { digest, since });
  };
  return {
    /** As it is at first. */
    addHere,
    /** One that is synced too. */
    add: (module: KeptModule) => {
      addHere(module);
      want(module.key);
    },
    part: (key: string) => say(key, "apart"),
    remove: (key: string) => {
      if (modules.delete(key)) say(key, "deleted");
    },
    /** As after a refresh of the page. */
    forget: () => read.clear(),
    /** As in a browser whose storage was cleared. */
    lose: () => {
      modules.clear();
      agreed.clear();
    },
    sync: async (files: Files): Promise<readonly Step[]> => {
      const steps = await runPromise(
        keepRound(files, { mine: mine(), agreed, read }),
      );
      for (const step of steps) apply(step);
      return steps;
    },
    codes: () =>
      Array.from(modules, ([key, module]) => `${key}:${saidBy(module)}`).sort(),
  };
}

const step = fc.oneof(
  fc.record({ _tag: fc.constant("write"), at: fc.nat(1), key, source }),
  fc.record({ _tag: fc.constant("remove"), at: fc.nat(1), key }),
  fc.record({ _tag: fc.constant("sync"), at: fc.nat(1) }),
  fc.record({ _tag: fc.constant("forget"), at: fc.nat(1) }),
);

/** The only file there, by its id. */
const onlyFile = (files: Files) =>
  runPromise(
    Effect.gen(function* () {
      const [home] = yield* files.list(files.root);
      const [folder] = yield* files.list(home!.id);
      const [file] = yield* files.list(folder!.id);
      return file!.id;
    }),
  );

const textOf = async (files: Files, id: string) =>
  (await runPromise(files.file(id))).text();

describe("keepRound", () => {
  it("leaves all devices with the same, whatever they do in turns", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 20 }), async (steps) => {
        const files = await runPromise(makeMemory);
        const devices = [device(), device()] as const;
        for (const one of steps) {
          const { add, remove, forget, sync } = devices[one.at]!;
          if (one._tag === "write") add(effect(one.key, one.source));
          else if (one._tag === "remove") remove(one.key);
          else if (one._tag === "forget") forget();
          else await sync(files);
        }
        for (const { sync } of [...devices, ...devices]) await sync(files);
        expect(devices[0].codes()).toEqual(devices[1].codes());
        // And then there is nothing left to do.
        const last = await devices[0].sync(files);
        expect(last.every(({ _tag }) => _tag === "agree")).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it("sends nothing that is only on a device, and leaves it as it is", async () => {
    await fc.assert(
      fc.asyncProperty(source, source, async (here, there) => {
        const files = await runPromise(makeMemory);
        const [mine, theirs] = [device(), device()];
        mine.addHere(effect("a", here));
        await mine.sync(files);
        expect(await runPromise(files.list(files.root))).toEqual([]);
        theirs.add(effect("a", there));
        for (const { sync } of [theirs, mine, theirs]) await sync(files);
        expect(mine.codes()).toEqual([`a:${here}`]);
        expect(theirs.codes()).toEqual([`a:${there}`]);
      }),
      { numRuns: 30 },
    );
  });

  it("leaves each device its own once one of them stops the sync", async () => {
    await fc.assert(
      fc.asyncProperty(source, source, async (before, after) => {
        const files = await runPromise(makeMemory);
        const [mine, theirs, late] = [device(), device(), device()];
        mine.add(effect("a", `kept ${before}`));
        for (const { sync } of [mine, theirs]) await sync(files);
        mine.part("a");
        for (const { sync } of [mine, theirs, late]) await sync(files);
        mine.addHere(effect("a", after));
        for (const { sync } of [mine, theirs, late]) await sync(files);
        expect(mine.codes()).toEqual([`a:${after}`]);
        expect(theirs.codes()).toEqual([`a:kept ${before}`]);
        expect(late.codes()).toEqual([]);
        const file = await onlyFile(files);
        expect(await textOf(files, file)).not.toContain("kept");
      }),
      { numRuns: 30 },
    );
  });

  it("deletes on each device what one of them deleted, unless it changed", async () => {
    await fc.assert(
      fc.asyncProperty(source, source, async (before, after) => {
        const files = await runPromise(makeMemory);
        const [mine, theirs] = [device(), device()];
        mine.add(effect("a", before));
        for (const { sync } of [mine, theirs]) await sync(files);
        mine.remove("a");
        theirs.add(effect("a", after));
        for (const { sync } of [mine, theirs, mine]) await sync(files);
        const left = before === after ? [] : [`a:${after}`];
        expect(mine.codes()).toEqual(left);
        expect(theirs.codes()).toEqual(left);
      }),
      { numRuns: 30 },
    );
  });

  it("keeps no code of one that was deleted", async () => {
    const files = await runPromise(makeMemory);
    const one = device();
    one.add(effect("a", "secret"));
    await one.sync(files);
    const id = await onlyFile(files);
    expect(await textOf(files, id)).toContain("secret");
    one.remove("a");
    await one.sync(files);
    expect(await textOf(files, id)).not.toContain("secret");
  });

  it("brings all of them to a browser that lost its storage", async () => {
    await fc.assert(
      fc.asyncProperty(fc.dictionary(key, source), async (sources) => {
        const files = await runPromise(makeMemory);
        const one = device();
        for (const [key, source] of Object.entries(sources))
          one.add(effect(key, source));
        await one.sync(files);
        const before = one.codes();
        one.lose();
        await one.sync(files);
        expect(one.codes()).toEqual(before);
      }),
      { numRuns: 30 },
    );
  });

  it("sends them all again to another place, and deletes none", async () => {
    const [before, after] = [
      await runPromise(makeMemory),
      await runPromise(makeMemory),
    ];
    const one = device();
    one.add(effect("a", "1"));
    await one.sync(before);
    await one.sync(after);
    expect(one.codes()).toEqual(["a:1"]);
    expect(await textOf(after, await onlyFile(after))).toContain('"1"');
  });

  it("has one of the marketplace once, and deletes it everywhere", async () => {
    const files = await runPromise(makeMemory);
    const [mine, theirs, third] = [device(), device(), device()];
    mine.add(effect("a", "1", "grain"));
    theirs.add(effect("b", "2", "grain"));
    await mine.sync(files);
    await theirs.sync(files);
    expect(theirs.codes()).toEqual(["b:2"]);
    await third.sync(files);
    expect(third.codes()).toEqual(["a:1"]);
    third.remove("a");
    for (const { sync } of [third, mine, theirs]) await sync(files);
    for (const { codes } of [third, mine, theirs]) expect(codes()).toEqual([]);
  });

  it("leaves a file alone that it can't read", async () => {
    await fc.assert(
      fc.asyncProperty(fc.json(), source, async (text, source) => {
        const files = await runPromise(makeMemory);
        const one = device();
        one.add(effect("a", source));
        await one.sync(files);
        const id = await onlyFile(files);
        await runPromise(files.replace(id, contentsOf(new Blob([text]))));
        one.add(effect("a", `${source}!`));
        await one.sync(files);
        expect(await textOf(files, id)).toBe(text);
      }),
      { numRuns: 30 },
    );
  });

  it("makes nothing there for who added nothing", async () => {
    const files = await runPromise(makeMemory);
    expect(await device().sync(files)).toEqual([]);
    expect(await runPromise(files.list(files.root))).toEqual([]);
  });
});
