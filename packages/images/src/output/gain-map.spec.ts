import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyJpeg, readNotes } from "../testings/jpeg";
import { withGainMap } from "./gain-map";
import { profileSegment } from "./jpeg";

const latin = (bytes: Uint8Array) => String.fromCharCode(...bytes);

describe("withGainMap", () => {
  it("is a photo, then a map where the photo says it is", async () => {
    await fc.assert(
      fc.property(
        anyJpeg,
        anyJpeg,
        fc.constantFrom(1, 2, 3, 4),
        fc.uint8Array({ maxLength: 99 }).map((it) => new Uint8Array(it)),
        (photo, map, headroom, profile) => {
          const file = withGainMap({
            ...{ photo: photo.jpeg, map: map.jpeg, headroom },
            segments: [profileSegment(profile), null],
          });
          const first = readNotes(file);
          const index = first.notes.find(({ body }) =>
            latin(body).startsWith("MPF\0"),
          )!;
          const view = new DataView(
            ...([index.body.buffer, index.body.byteOffset] as const),
          );
          // After the name: a header, three entries, then two pictures.
          const entry = (i: number) => 4 + 8 + 2 + 3 * 12 + 4 + i * 16;
          const photoLength = view.getUint32(entry(0) + 4);
          const mapLength = view.getUint32(entry(1) + 4);
          const mapAt = index.at + 4 + view.getUint32(entry(1) + 8);
          expect(mapAt).toBe(photoLength);
          expect(mapAt + mapLength).toBe(file.length);

          expect(file.slice(first.pictureAt, mapAt)).toEqual(photo.picture);
          const second = readNotes(file, mapAt);
          expect([...file.subarray(mapAt, mapAt + 2)]).toEqual([0xff, 0xd8]);
          expect(file.slice(second.pictureAt)).toEqual(map.picture);

          const said = first.notes.map(({ body }) => latin(body)).join();
          expect(said).toContain(`Item:Length="${mapLength}"`);
          const about = second.notes.map(({ body }) => latin(body)).join();
          expect(about).toContain(`hdrgm:GainMapMax="${headroom}"`);
          expect(about).toContain("urn:iso:std:iso:ts:21496:-1\0");
        },
      ),
    );
  });
});
