import type { Facts } from "./report";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { usual } from "../../testings/policy";
import { troubles } from "../../testings/trouble";
import { emptyRecord, note } from "./record";
import { troubleReport } from "./report";

const size = fc.integer({ min: 0, max: 1e9 });
const facts: fc.Arbitrary<Facts> = fc.record({
  screen: fc.record({ width: size, height: size, ratio: size }),
  cores: size,
  storage: fc.option(fc.record({ used: size, most: size })),
  photo: fc.option(
    fc.record({
      type: fc.constantFrom("image/jpeg", "image/x-fuji-raf"),
      ...{ bytes: size, steps: size, versions: size },
    }),
  ),
  ...{ photos: size, pluginsOff: size, effectsAdded: size },
});

/** What no report has by itself, so that it can be looked for. */
const secrets = fc
  .stringMatching(/^[a-z]{6,12}$/)
  .map((word) => `§${word}.jpg`);
const plain = fc.constantFrom(
  ...["DrawFailed", "RangeError", "TypeError", "UnreadablePhoto"],
);

const reportOf = (
  open: Facts,
  trouble: Parameters<typeof note>[1],
  names: readonly string[] = [],
) =>
  troubleReport({
    ...{ about: "Browser", facts: open, names, now: 0 },
    record: note(emptyRecord, trouble, usual.page.record),
  });

it("never has what an error says that could quote anything", async () => {
  await fc.assert(
    fc.property(
      facts,
      troubles,
      fc.string(),
      secrets,
      (open, trouble, name, secret) => {
        fc.pre(!/^(?:DrawFailed|\w+Error|UnreadablePhoto)$/.test(name));
        const said = `Could not read ${secret}`;
        const report = reportOf(open, {
          ...{ _tag: "trouble", trouble: { ...trouble, name, said } },
        });
        expect(report).not.toContain(secret);
        expect(report).toContain(trouble.text);
      },
    ),
  );
});

it("has what the browser says, but for the names of open photos", async () => {
  await fc.assert(
    fc.property(
      facts,
      troubles,
      plain,
      fc.uniqueArray(secrets, { minLength: 1 }),
      fc.stringMatching(/^[A-Z][a-z]{3,20}$/),
      (open, trouble, name, names, word) => {
        const said = `${word} ${names.join(" ")}`;
        const report = reportOf(
          open,
          { _tag: "trouble", trouble: { ...trouble, name, said } },
          names,
        );
        expect(report).toContain(word);
        for (const secret of names) expect(report).not.toContain(secret);
      },
    ),
  );
});

it("keeps each thing that went wrong on a line of its own", async () => {
  await fc.assert(
    fc.property(facts, troubles, (open, trouble) => {
      const report = reportOf(open, { _tag: "trouble", trouble });
      const [, list] = report.split("What went wrong\n");
      expect(list?.split("\n")).toHaveLength(1);
      expect(list).toContain(new Date(trouble.at).toISOString());
    }),
  );
});
