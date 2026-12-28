import { ExportFormatSchema } from "@shikanime-studio/images";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { addedAtom, exportersAtom } from "../plugins/plugin-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { exportOptionsAtom, usedOptionsAtom } from "./export-atoms";
import { exporterSwitch, formatAmong, ownExporters } from "./exporters";

afterEach(() => localStorage.clear());

const format = fc.constantFrom(...ExportFormatSchema.literals);

describe("ownExporters", () => {
  it("tells them apart by all that names a file", () => {
    for (const key of ["id", "name", "extension", "order"] as const) {
      const all = ownExporters.map((one) => one[key]);
      expect(new Set(all).size).toBe(all.length);
    }
  });
});

describe("formatAmong", () => {
  it("is what was asked for, or else the first there is", async () => {
    await fc.assert(
      fc.property(fc.subarray([...ownExporters]), format, (on, wanted) => {
        const isOn = on.some(({ id }) => id === wanted);
        const used = formatAmong(on, wanted);
        expect(used).toBe(isOn ? wanted : (on[0]?.id ?? wanted));
      }),
    );
  });
});

describe("exportersAtom", () => {
  it("has those that are on, and one of them is always used", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.subarray([...ownExporters]),
        format,
        async (off, type) => {
          localStorage.clear();
          const registry = makeRegistry();
          const stop = registry.mount(usedOptionsAtom);
          const options = { type, quality: 0.5 };
          registry.set(exportOptionsAtom, options);
          for (const one of off) {
            registry.set(switchPluginAtom, {
              ...{ id: exporterSwitch(one), isOn: false },
            });
          }
          const expected = ownExporters.filter(
            (one) => one.isAlwaysOn || !off.includes(one),
          );
          const check = () => {
            expect(registry.get(exportersAtom)).toEqual(expected);
            const used = registry.get(usedOptionsAtom);
            expect(expected.map(({ id }) => id)).toContain(used.type);
            // What was chosen is back with its exporter.
            expect(registry.get(exportOptionsAtom)).toEqual(options);
          };
          check();
          await expect
            .poll(
              () =>
                AsyncResult.getOrElse(registry.get(addedAtom), () => null)
                  ?.exporters,
              { interval: 1 },
            )
            .toEqual(expected);
          check();
          stop();
          registry.dispose();
        },
      ),
      { numRuns: 40 },
    );
  });
});
