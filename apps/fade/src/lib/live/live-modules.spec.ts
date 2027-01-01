import type { Allowed, LiveModule } from "./live-modules";
import { Capability } from "@shikanime-studio/modules";
import { anyCapability as capability } from "@shikanime-studio/modules/testings/capability";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addLiveAtom,
  allowanceAtom,
  allowedWith,
  forgetLiveAtom,
  liveModulesAtom,
  withLive,
} from "./live-modules";

const id = fc.stringMatching(/^[a-z][a-z0-9]{2,5}$/);
const live = (name: string, source: string): LiveModule => ({
  source,
  declaration: { id: name, label: name, needs: [] },
});

describe("modules that are added", () => {
  it("are there once for each id, with the last code", async () => {
    await fc.assert(
      fc.property(fc.array(fc.tuple(id, fc.string())), (added) => {
        const all = added.reduce<ReadonlyArray<LiveModule>>(
          (before, [name, source]) => withLive(before, live(name, source)),
          [],
        );
        const last = new Map(added);
        expect(
          all.map(({ declaration, source }) => [declaration.id, source]),
        ).toEqual([...last]);
      }),
    );
  });

  it("have what was last said of each capability", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.record({ id, capability, isAllowed: fc.boolean() })),
        (said) => {
          const all = said.reduce<Allowed>(allowedWith, {});
          const last = new Map(
            said.map((one) => [
              `${one.id} ${Capability.keyOf(one.capability)}`,
              one.isAllowed,
            ]),
          );
          const allowed = Object.entries(all).flatMap(([name, capabilities]) =>
            capabilities.map((one) => `${name} ${Capability.keyOf(one)}`),
          );
          expect(new Set(allowed)).toEqual(
            new Set([...last].flatMap(([key, is]) => (is ? [key] : []))),
          );
        },
      ),
    );
  });

  it("ask again once they have other code, or were deleted", async () => {
    await fc.assert(
      fc.property(id, capability, fc.boolean(), (name, one, isOther) => {
        const registry = make();
        registry.set(addLiveAtom, live(name, "one"));
        registry.set(allowanceAtom, {
          ...{ id: name, capability: one, isAllowed: true },
        });
        registry.set(addLiveAtom, live(name, "one"));
        expect(registry.get(allowanceAtom)[name]).toEqual([one]);
        if (isOther) registry.set(addLiveAtom, live(name, "two"));
        else registry.set(forgetLiveAtom, name);
        expect(registry.get(allowanceAtom)[name]).toBeUndefined();
        expect(registry.get(liveModulesAtom)).toHaveLength(isOther ? 1 : 0);
        registry.set(forgetLiveAtom, name);
      }),
      { numRuns: 30 },
    );
  });
});
