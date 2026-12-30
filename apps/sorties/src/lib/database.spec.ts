import * as fc from "fast-check";
import { expect, it } from "vitest";
import { withoutAddresses } from "./database";

const someone = fc.constantFrom("ana", "bo", "chi");
const sortie = fc.record({
  title: fc.string(),
  ledBy: someone,
  requestedBy: someone,
  guests: fc.array(fc.record({ name: fc.string(), email: fc.emailAddress() })),
});

it("tells the addresses of guests only to who runs the sortie", async () => {
  await fc.assert(
    fc.property(sortie, someone, (sortie, reader) => {
      const isRunning = [sortie.ledBy, sortie.requestedBy].includes(reader);
      expect(withoutAddresses(sortie, reader)).toEqual({
        ...sortie,
        guests: isRunning ? sortie.guests : [],
      });
    }),
  );
});
