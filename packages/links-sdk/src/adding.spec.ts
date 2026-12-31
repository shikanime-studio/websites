import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { AddedSchema, addSortiePage } from "./adding";

const read = Schema.decodeUnknownOption(AddedSchema);

it("brings a sortie to Links, and nothing that is none", async () => {
  await fc.assert(
    fc.property(
      fc.oneof(fc.stringMatching(/^[a-f0-9]{24}$/), fc.string()),
      (sortie) => {
        const { origin, searchParams } = new URL(
          addSortiePage("https://links.example", sortie),
        );
        expect(origin).toBe("https://links.example");
        expect(read(Object.fromEntries(searchParams))).toEqual(
          /^[a-f0-9]{24}$/.test(sortie)
            ? Option.some({ sortie })
            : Option.none(),
        );
      },
    ),
  );
});
