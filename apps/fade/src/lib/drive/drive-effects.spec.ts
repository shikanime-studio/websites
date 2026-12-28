// @vitest-environment node
import type { OwnEffect } from "../effects/own-effects";
import type { DriveRound } from "./drive-effects";
import { contentsOf, makeMemory } from "@shikanime-studio/vfs";
import { Effect, Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  fileOf,
  readEffect,
  removeEffect,
  standingOf,
  syncEffects,
  writeEffect,
} from "./drive-effects";
import { driveFolderFor, PluginsFolder } from "./drive-sync";

const { runPromise } = Effect;
type Drive = Effect.Success<typeof makeMemory>;

const key = fc.constantFrom("a", "b", "c");
const source = fc.string({ maxLength: 4 });
const own: fc.Arbitrary<OwnEffect> = fc.record(
  {
    ...{ key: fc.string(), addedAt: fc.nat(), source: fc.string() },
    origin: fc.record({ id: fc.string(), source: fc.string() }),
  },
  { requiredKeys: ["key", "addedAt", "source"] },
);

/** One computer or phone, with the effects that someone added to it. */
function device() {
  const effects = new Map<string, OwnEffect>();
  const read = new Map();
  const change = (key: string, part: Partial<OwnEffect>) =>
    effects.set(key, { ...effects.get(key)!, ...part });
  return {
    effects,
    write: (key: string, source: string) =>
      effects.set(key, { key, addedAt: 0, ...effects.get(key), source }),
    /** As after a refresh of the page. */
    forget: () => read.clear(),
    sync: async (drive: Drive, isSent: boolean): Promise<DriveRound> => {
      const round = await runPromise(
        syncEffects(drive, [...effects.values()], {
          ...{ isSent, read, nameOf: ({ key }: OwnEffect) => key },
        }),
      );
      for (const [key, source] of round.settled)
        change(key, { inDrive: source });
      return round;
    },
    change,
  };
}

const step = fc.oneof(
  fc.record({ _tag: fc.constant("write"), at: fc.nat(1), key, source }),
  fc.record({
    ...{ _tag: fc.constant("sync"), at: fc.nat(1), isSent: fc.boolean() },
  }),
  fc.record({ _tag: fc.constant("forget"), at: fc.nat(1) }),
);

describe("the file of an effect", () => {
  it("reads back as what was written, under its own name only", async () => {
    await fc.assert(
      fc.property(own, fc.string(), fc.string(), (effect, name, file) => {
        const text = Option.getOrThrow(writeEffect(effect, name));
        const { source, addedAt, origin } = effect;
        const read = Option.getOrNull(readEffect(fileOf(effect.key), text));
        expect(read).toMatchObject({ key: effect.key, source, addedAt });
        expect(read?.origin).toEqual(origin);
        fc.pre(file !== fileOf(effect.key));
        expect(Option.isNone(readEffect(file, text))).toBe(true);
      }),
    );
  });

  it("is nothing for any other text", async () => {
    await fc.assert(
      fc.property(fc.string(), fc.json(), (file, text) => {
        expect(Option.isNone(readEffect(file, text))).toBe(true);
        expect(Option.isNone(readEffect(file, file))).toBe(true);
      }),
    );
  });
});

describe("standingOf", () => {
  it("never sends over code that this device has not seen", async () => {
    const text = fc.constantFrom("a", "b", "c");
    const maybe = fc.option(text, { nil: undefined });
    await fc.assert(
      fc.property(text, maybe, maybe, (mine, last, theirs) => {
        const standing = standingOf(mine, last, theirs);
        expect(standing === "same").toBe(mine === theirs);
        if (standing === "send" && theirs !== undefined)
          expect(theirs).toBe(last);
        if (standing === "newer") expect(mine).toBe(last);
        if (standing === "both")
          expect(new Set([mine, last, theirs]).size).toBe(3);
      }),
    );
  });
});

describe("syncEffects", () => {
  it("loses no code of any device, whatever they do in turns", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 20 }), async (steps) => {
        const drive = await runPromise(makeMemory);
        const devices = [device(), device()] as const;
        for (const one of steps) {
          const { effects, write, forget, sync } = devices[one.at]!;
          if (one._tag === "write") write(one.key, one.source);
          else if (one._tag === "forget") forget();
          else {
            const before = new Map(effects);
            const { offers, changes } = await sync(drive, one.isSent);
            for (const [key, effect] of effects)
              expect(effect.source).toBe(before.get(key)?.source);
            for (const { key } of offers) expect(effects.has(key)).toBe(false);
            for (const [key, { theirs }] of changes)
              expect(theirs.source).not.toBe(effects.get(key)?.source);
          }
        }
        // Each choice is for what is in the drive, until nothing is left.
        for (const { effects, sync, change } of devices) {
          const { offers, changes } = await sync(drive, true);
          for (const { key, source, addedAt } of offers)
            effects.set(key, { key, addedAt, source, inDrive: source });
          for (const [key, { theirs }] of changes)
            change(key, { source: theirs.source, inDrive: theirs.source });
        }
        for (const { sync, change } of devices) {
          const { offers, changes } = await sync(drive, true);
          for (const { key, source, addedAt } of offers)
            devices[0].effects.set(key, {
              key,
              addedAt,
              source,
              inDrive: source,
            });
          for (const [key, { theirs }] of changes)
            change(key, { source: theirs.source, inDrive: theirs.source });
        }
        const codes = devices.map(({ effects }) =>
          Array.from(
            effects.values(),
            ({ key, source }) => `${key}:${source}`,
          ).sort(),
        );
        expect(codes[0]).toEqual(codes[1]);
      }),
      { numRuns: 60 },
    );
  });

  it("puts nothing in a drive until someone says so", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.tuple(key, source)), async (texts) => {
        const drive = await runPromise(makeMemory);
        const { write, sync } = device();
        for (const [key, source] of texts) write(key, source);
        await sync(drive, false);
        expect(await runPromise(drive.list(drive.root))).toEqual([]);
      }),
      { numRuns: 30 },
    );
  });

  it("offers an effect of the marketplace once, and not where it is", async () => {
    const drive = await runPromise(makeMemory);
    const origin = { id: "grain", source: "" };
    const [mine, theirs, third] = [device(), device(), device()];
    mine.effects.set("a", { key: "a", addedAt: 1, source: "1", origin });
    theirs.effects.set("b", { key: "b", addedAt: 2, source: "2", origin });
    await mine.sync(drive, true);
    expect((await theirs.sync(drive, true)).offers).toEqual([]);
    const { offers } = await third.sync(drive, true);
    expect(offers.map(({ key }) => key)).toEqual(["a"]);
  });

  it("leaves a file alone that it can't read", async () => {
    await fc.assert(
      fc.asyncProperty(fc.json(), key, source, async (text, key, source) => {
        const drive = await runPromise(makeMemory);
        const one = device();
        one.write(key, source);
        await one.sync(drive, true);
        const path = Effect.gen(function* () {
          const [home] = yield* drive.list(drive.root);
          const [folder] = yield* drive.list(home!.id);
          const [file] = yield* drive.list(folder!.id);
          return file!.id;
        });
        const id = await runPromise(path);
        const blob = new Blob([text]);
        await runPromise(drive.replace(id, contentsOf(blob)));
        one.write(key, `${source}!`);
        await one.sync(drive, true);
        const file = await runPromise(drive.file(id));
        expect(await file.text()).toBe(text);
      }),
      { numRuns: 30 },
    );
  });
});

describe("removeEffect", () => {
  it("takes one out, and it is offered no more", async () => {
    const drive = await runPromise(makeMemory);
    const [mine, theirs] = [device(), device()];
    mine.write("a", "1");
    mine.write("b", "2");
    await mine.sync(drive, true);
    await runPromise(removeEffect(drive, "a"));
    const { offers } = await theirs.sync(drive, false);
    expect(offers.map(({ key }) => key)).toEqual(["b"]);
  });
});

describe("driveFolderFor", () => {
  it("gives a folder of photos another name than that of the effects", async () => {
    const drive = await runPromise(makeMemory);
    const folder = await runPromise(
      driveFolderFor(drive, PluginsFolder, new Set()),
    );
    const { name } = await runPromise(drive.stat(folder));
    expect(name).not.toBe(PluginsFolder);
  });
});
