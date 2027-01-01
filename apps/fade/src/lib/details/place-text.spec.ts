import { placeAt } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { mapOf, pinOf, placeOf, textOfPin, textOfPlace } from "./place-text";

/** In whole ten thousandths, which no program writes with an exponent. */
const degrees = (most: number) =>
  fc.integer({ min: -most * 1e4, max: most * 1e4 }).map((parts) => parts / 1e4);
const place = fc
  .tuple(degrees(90), degrees(180))
  .map(([latitude, longitude]) => placeAt(latitude, longitude)!);

const side = (value: number, [above, below]: readonly [string, string]) =>
  value < 0 ? below : above;
const comma = (value: number) => value.toFixed(4).replace(".", ",");

describe("placeOf", () => {
  it("reads every way to write a place", async () => {
    await fc.assert(
      fc.property(place, fc.nat(20), (place, zoom) => {
        const { latitude: n, longitude: e } = place;
        const written = [
          textOfPlace(place),
          mapOf(place),
          textOfPin(pinOf(place)),
          `  ${n} ${e} `,
          `${comma(n)}; ${comma(e)}`,
          `${Math.abs(n)}° ${side(n, ["N", "S"])}, ${Math.abs(e)}° ${side(e, ["E", "W"])}`,
          `https://www.google.com/maps/place/A+B/@1.5,2.5,${zoom}z/data=!3m1!3d${n}!4d${e}`,
          `https://www.google.com/maps/@${n},${e},${zoom}z`,
          `https://www.google.com/maps/search/?api=1&query=${n}%2C${e}`,
          `https://maps.apple.com/?ll=${n},${e}&q=Here`,
          `https://www.openstreetmap.org/#map=${zoom}/${n}/${e}`,
          `geo:${n},${e}?z=${zoom}`,
        ];
        for (const text of written) expect(placeOf(text)).toEqual(place);
      }),
    );
  });

  it("reads degrees, minutes and seconds", async () => {
    const parts = fc.tuple(fc.nat(89), fc.nat(59), fc.nat(59));
    await fc.assert(
      fc.property(parts, parts, (north, east) => {
        const text = ([d, m, s]: typeof north) => `${d}°${m}'${s}"`;
        const size = ([d, m, s]: typeof north) => d + m / 60 + s / 3600;
        expect(placeOf(`${text(north)}S ${text(east)}W`)).toEqual(
          placeAt(-size(north), -size(east)),
        );
      }),
    );
  });

  it("is none for anything else", async () => {
    const word = fc.string().filter((text) => !/\d.*\d/.test(text));
    await fc.assert(
      fc.property(word, (text) => {
        expect(placeOf(text)).toBeNull();
      }),
    );
    expect(placeOf("95, 20")).toBeNull();
  });
});
