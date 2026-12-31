import * as fc from "fast-check";
import { expect, it } from "vitest";
import { appliedIn, pendingAmong } from "./pending-migrations";

const names = fc.uniqueArray(
  fc.stringMatching(/^\d{4}_[a-z]{1,9}$/).map((name) => `${name}.sql`),
);

const answerOf = (applied: readonly string[]) =>
  JSON.stringify([{ results: applied.map((name) => ({ name })) }]);

it("finds what the database didn't have, in order, and nothing else", async () => {
  await fc.assert(
    fc.property(names, fc.func(fc.boolean()), (files, isApplied) => {
      const applied = files.filter((name) => isApplied(name));
      const waiting = files.filter((name) => !isApplied(name));
      expect(pendingAmong(files, appliedIn(answerOf(applied)))).toEqual(
        waiting.sort(),
      );
    }),
  );
});

it("leaves alone what is no migration, and what only the database knows", async () => {
  await fc.assert(
    fc.property(names, names, (files, others) => {
      const folder = [...files, "meta"];
      expect(pendingAmong(folder, [...files, ...others])).toEqual([]);
    }),
  );
});

it("never takes an answer that it can't read for an empty one", async () => {
  await fc.assert(
    fc.property(
      fc.oneof(
        fc.string(),
        fc.json(),
        fc.constantFrom("[]", '[{"success":false}]', '{"error":{}}'),
      ),
      (answer) => {
        expect(() => appliedIn(answer)).toThrow();
      },
    ),
  );
});
