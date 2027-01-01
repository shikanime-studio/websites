import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { baseName } from "../photos/fs";
import { plainName } from "../projects/place";
import { shotName } from "./shot-name";

const model = fc.stringMatching(/^[A-Z][\w-]{0,8}[A-Z0-9]$/);
const two = (most: number, least = 0) =>
  fc.integer({ min: least, max: most }).map((one) => `${one}`.padStart(2, "0"));
const takenAt = fc
  .tuple(
    ...[fc.integer({ min: 1990, max: 2100 }), two(12, 1), two(28, 1)],
    ...[two(23), two(59), two(59)],
  )
  .map(([year, month, day, hour, minute, second]) =>
    [`${year}:${month}:${day}`, `${hour}:${minute}:${second}`].join(" "),
  );
const name = fc.stringMatching(/^DSCF\d{4}$/);
const shot = fc.record({ model, takenAt });
/** The RAW and the JPEG of a shot, which the camera may count as two. */
const pair = fc.tuple(name, name);

describe("the name of a photo from a camera", () => {
  it("is one for the RAW and the JPEG, and differs from that of any other", async () => {
    await fc.assert(
      fc.property(shot, shot, pair, (one, other, [raw, jpeg]) => {
        const called = baseName(shotName(`${raw}.raf`, one));
        expect(baseName(shotName(`${jpeg}.jpg`, one))).toBe(called);
        const same =
          one.takenAt === other.takenAt &&
          one.model.replaceAll("_", "-") === other.model.replaceAll("_", "-");
        expect(baseName(shotName(`${raw}.raf`, other)) === called).toBe(same);
      }),
    );
  });

  it("sorts the photos of a camera by their time", async () => {
    await fc.assert(
      fc.property(model, fc.array(takenAt), (camera, times) => {
        const named = (time: string) =>
          shotName("a.jpg", { model: camera, takenAt: time });
        expect([...times].sort().map(named)).toEqual(times.map(named).sort());
      }),
    );
  });

  it("has the camera in it when its clock was never set", async () => {
    const unset = fc.constantFrom("0000:00:00 00:00:00", "", "no time");
    await fc.assert(
      fc.property(model, unset, name, (camera, time, file) => {
        const called = shotName(file, { model: camera, takenAt: time });
        expect(called).toBe(`${camera.replaceAll("_", "-")} ${file}`);
      }),
    );
  });

  it("stays when the photo tells nothing of its camera", async () => {
    await fc.assert(
      fc.property(
        name,
        fc.option(takenAt, { nil: undefined }),
        (file, time) => {
          expect(shotName(file, { model: undefined, takenAt: time })).toBe(
            file,
          );
        },
      ),
    );
  });

  it("is one that every place can keep, whatever the photo says", async () => {
    await fc.assert(
      fc.property(fc.string({ maxLength: 60 }), takenAt, (camera, time) => {
        const called = shotName("DSCF0001.RAF", {
          model: camera,
          takenAt: time,
        });
        expect(plainName(called)).toBe(called);
      }),
    );
  });
});
