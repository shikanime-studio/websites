import * as fc from "fast-check";

/** Without -0, which is the same place, and loses its sign on the way. */
const between = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true }).map((value) => value + 0);
const degrees = (most: number) => between(-most, most);

export const point = fc.record({ lat: degrees(90), lng: degrees(180) });

export const position = fc.record({
  lat: degrees(90),
  lng: degrees(180),
  accuracy: between(0, 100_000),
});
