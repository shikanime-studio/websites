import type { FileItem } from "./fs";
import type { Viewer } from "./viewer-atoms";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { File as FileIcon } from "lucide-react";
import { afterEach, describe, expect, it } from "vitest";
import { addedAtom, viewersAtom } from "../plugins/plugin-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { ownViewersAtom, switchOf, viewerOf } from "./viewer-atoms";

afterEach(() => localStorage.clear());

const types = ["image/png", "video/webm", "audio/wav", undefined];

const file = (mimeType: string | undefined): FileItem => ({
  ...{ id: "a", key: "a", isKeyFixed: true, name: "a", size: 1, modifiedAt: 0 },
  ...{ read: Effect.succeed(new File([], "a")), sidecars: [], mimeType },
});

/** Viewers of different orders, each for some of the types. */
const viewers = fc
  .uniqueArray(
    fc.record({
      id: fc.stringMatching(/^[a-z]{1,4}$/),
      order: fc.nat(100),
      isAlwaysOn: fc.boolean(),
      takes: fc.subarray(types),
    }),
    { selector: ({ order }) => order, maxLength: 5 },
  )
  .map((all) =>
    all.map(({ id, order, isAlwaysOn, takes }): Viewer => ({
      ...{ id: `${id}${String(order)}`, order, isAlwaysOn },
      ...{ title: "viewer.photo", icon: FileIcon },
      shows: ({ mimeType }) => takes.includes(mimeType),
      Show: () => null,
    })),
  );

describe("viewersAtom", () => {
  it("shows a file with the first one that is on, at once and once they run", async () => {
    await fc.assert(
      fc.asyncProperty(
        viewers.chain((all) => fc.tuple(fc.constant(all), fc.subarray(all))),
        async ([all, off]) => {
          localStorage.clear();
          const registry = makeRegistry();
          const stop = registry.mount(viewersAtom);
          registry.set(ownViewersAtom, all);
          for (const viewer of off) {
            registry.set(switchPluginAtom, {
              id: switchOf(viewer),
              isOn: false,
            });
          }
          const expected = all
            .filter((viewer) => viewer.isAlwaysOn || !off.includes(viewer))
            .sort((a, b) => a.order - b.order);
          const check = () => {
            const shown = registry.get(viewersAtom);
            expect(shown).toEqual(expected);
            for (const type of types) {
              expect(viewerOf(shown, file(type))).toBe(
                expected.find((viewer) => viewer.shows(file(type))),
              );
            }
          };
          check();
          await expect
            .poll(
              () =>
                AsyncResult.getOrElse(registry.get(addedAtom), () => null)
                  ?.viewers,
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
