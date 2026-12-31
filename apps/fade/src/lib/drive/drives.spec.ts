import type { Drive } from "./drives";
import { layerMemory, Vfs } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { addedAtom, drivesAtom } from "../plugins/plugin-atoms";
import { openDrivePlace } from "../projects/place";
import { Drives, ownDrives, projectDrive, StudioDrive } from "./drives";

const id = fc.stringMatching(/^[a-z]{1,6}$/);

const drive = (id: string): Drive => ({
  ...{ id, name: id, page: "", order: 0, isRenewed: false },
  files: Effect.provide(Vfs, layerMemory),
  prepare: Effect.void,
  connect: Effect.void,
  disconnect: Effect.void,
  says: {
    notConnected: "drive.connectFailed",
    signedOut: "drive.signedOut.studio",
    silent: "drive.silent.studio",
  },
});

describe("drivesAtom", () => {
  it("has the drives of Fade at once, and still once their plugins run", async () => {
    const registry = makeRegistry();
    const stop = registry.mount(drivesAtom);
    expect(registry.get(drivesAtom)).toEqual(ownDrives);
    await expect
      .poll(
        () =>
          AsyncResult.getOrElse(registry.get(addedAtom), () => null)?.drives,
      )
      .toEqual(ownDrives);
    expect(registry.get(drivesAtom)).toEqual(ownDrives);
    stop();
    registry.dispose();
  });
});

describe("openDrivePlace", () => {
  it("opens a folder of a drive that is there, and no other", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(fc.oneof(id, fc.constant(StudioDrive))),
        fc.option(id, { nil: undefined }),
        async (ids, kind) => {
          const kept = { drive: "1", name: "shoot", ...(kind && { kind }) };
          const place = await Effect.runPromise(
            Effect.provideService(openDrivePlace(kept), Drives, ids.map(drive)),
          );
          // What says nothing is from the time when there was only one.
          const isThere = ids.includes(kind ?? StudioDrive);
          expect(place?.kept ?? null).toEqual(isThere ? kept : null);
        },
      ),
    );
  });
});

describe("projectDrive", () => {
  it("is the same for one project, and another for another", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), fc.uuid(), async (one, other) => {
        expect(projectDrive(one)).toBe(projectDrive(one));
        expect(projectDrive(one).id === projectDrive(other).id).toBe(
          one === other,
        );
        const taken = ownDrives.map(({ id }) => id);
        expect(taken).not.toContain(projectDrive(one).id);
      }),
    );
  });
});
