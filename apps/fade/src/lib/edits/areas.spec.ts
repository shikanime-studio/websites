import type { Layer } from "./edit-graph";
import type { PhotoEdits } from "./edits";
import { everyColor } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { areaOf, placeLayer } from "./areas";
import { layersIn, placesIn } from "./edit-graph";
import {
  addLayer,
  createEdits,
  GlobalLayerId,
  globalLayerOf,
  patchLayer,
  PlaceKinds,
  setParam,
  systemStamp,
} from "./edits";

const area = fc.constantFrom(...PlaceKinds);
const settings = fc.record({
  exposure: fc.constantFrom(0.5, 1),
  opacity: fc.constantFrom(0.5, 1),
});
type Settings = typeof settings extends fc.Arbitrary<infer A> ? A : never;

const layerOf = (edits: PhotoEdits, id: string): Layer =>
  layersIn(edits.draft).find((layer) => layer.id === id)!;

/** Edits whose overlay with this id does something. */
const doing = (
  edits: PhotoEdits,
  id: string,
  { exposure, opacity }: Settings,
) =>
  setParam(
    patchLayer(edits, id, { opacity }),
    ...([id, "light", "exposure", exposure] as const),
  );

const looks = ({ modules, opacity, visible }: Layer) => ({
  ...{ modules, opacity, visible },
});

describe("placeLayer", () => {
  it("keeps what a step does, its place and a name of its own, wherever it works", async () => {
    await fc.assert(
      fc.property(
        ...([area, fc.array(area, { minLength: 1 }), settings] as const),
        fc.option(fc.constantFrom("Sky", "Radial light", "Skin 1")),
        (first, areas, what, name) => {
          const made = addLayer(
            addLayer(createEdits(systemStamp), first, systemStamp, {
              id: "one",
              ...(name !== null && { name }),
            }),
            ...(["radial", systemStamp] as const),
          );
          const before = doing(made, "one", what);
          const after = areas.reduce(
            (edits, to) => placeLayer(edits, "one", to, "new"),
            before,
          );
          const [old, now] = [before, after].map((e) => layerOf(e, "one"));
          expect(looks(now!)).toEqual(looks(old!));
          expect(areaOf(now!)).toBe(areas.at(-1));
          expect(placesIn(after.draft)).toEqual(placesIn(before.draft));
          // One that nobody gave it says where it works.
          if (name !== null) expect(now!.name).toBe(name);
          else expect(now!.name.toLowerCase()).toContain(areas.at(-1));
          const names = layersIn(after.draft).map((layer) => layer.name);
          expect(new Set(names).size).toBe(names.length);
        },
      ),
    );
  });

  it("puts what the global step does in one of its own, and leaves the lens", async () => {
    await fc.assert(
      fc.property(area, settings, (to, what) => {
        const plain = createEdits(systemStamp);
        const before = setParam(
          doing(plain, GlobalLayerId, what),
          ...([GlobalLayerId, "lens", "distortion", 0.5] as const),
        );
        const after = placeLayer(before, GlobalLayerId, to, "new");
        if (to === "whole") {
          expect(after).toBe(before);
          return;
        }
        const moved = layerOf(after, "new");
        expect(areaOf(moved)).toBe(to);
        expect(moved.modules).toEqual({ light: { exposure: what.exposure } });
        expect(moved.opacity).toBe(what.opacity);
        const left = globalLayerOf(after.draft);
        expect(left.modules).toEqual({ lens: { distortion: 0.5 } });
        expect(left.opacity).toBe(1);
      }),
    );
  });

  it("works in the area that is chosen and nothing else, but keeps colors for a range", async () => {
    await fc.assert(
      fc.property(area, (to) => {
        const range = { ...everyColor, hue: 0.5, hueWidth: 0.1 };
        const start = createEdits(systemStamp);
        const from = to === "radial" ? "linear" : "radial";
        const limited = addLayer(start, from, systemStamp, {
          ...{ id: "one", range },
        });
        const now = layerOf(placeLayer(limited, "one", to, "new"), "one");
        expect(now.range).toEqual(to === "range" ? range : undefined);
      }),
    );
  });
});
