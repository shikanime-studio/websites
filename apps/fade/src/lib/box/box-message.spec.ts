import type { BoxState } from "./box-atoms";
import { languages } from "@shikanime-studio/design/i18n";
import { FilesAway } from "@shikanime-studio/fade-sdk/project";
import { OutOfCapacity } from "@shikanime-studio/std/out-of-capacity";
import { Denied, Full, Unavailable } from "@shikanime-studio/vfs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { useWords } from "../../i18n/messages";
import { hookIn } from "../../i18n/testing";
import { boxNotices, boxStatus, boxTrouble } from "./box-message";

const says = languages.map(({ code }) => hookIn(code, useWords));
const Synced: BoxState = {
  ...{ isSynced: true, sending: null, problems: [], stopped: null },
};
const noCapacity = new Unavailable({
  message: new OutOfCapacity({ until: 0 }).message,
});
const lacksNetwork = [
  new Unavailable({ message: "" }),
  new FilesAway(),
  noCapacity,
];
const needsSomeone = [new Full(), new Denied()];

describe("what sync says", () => {
  it("leaves to the switch that all is synced", () => {
    for (const say of says) {
      expect(boxStatus(Synced, say)).toBeNull();
      expect(boxStatus({ ...Synced, isSynced: false }, say)).not.toBeNull();
    }
  });

  it("tells what stopped it before all else", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...lacksNetwork, ...needsSomeone),
        fc.constantFrom(...says),
        fc.nat(),
        fc.nat(),
        (stopped, say, done, total) => {
          const busy = { ...Synced, stopped, sending: { done, total } };
          expect(boxStatus(busy, say)).toBe(
            boxStatus({ ...Synced, stopped }, say),
          );
          expect(boxStatus(busy, say)).not.toBe(boxStatus(Synced, say));
        },
      ),
    );
  });

  it("tells a service without capacity from a lack of network", () => {
    for (const say of says) {
      const [full, away] = [noCapacity, new FilesAway()].map((stopped) =>
        boxStatus({ ...Synced, stopped }, say),
      );
      expect(full).toBe(say("failed.outOfCapacity"));
      expect(full).not.toBe(away);
    }
  });

  it("asks for help only where time does not solve it", () => {
    expect(boxTrouble(Synced)).toBeNull();
    for (const stopped of lacksNetwork) {
      expect(boxTrouble({ stopped })).toBeNull();
    }
    for (const stopped of needsSomeone) {
      expect(boxTrouble({ stopped })).not.toBeNull();
    }
  });

  it("names a photo once for each thing that is wrong with it", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.constantFrom("a.jpg", "b.jpg")),
        fc.constantFrom(...says),
        (names, say) => {
          const error = new Full();
          const problems = names.map((name) => ({ name, error }));
          const told = boxNotices({ problems }, say);
          expect(told).toHaveLength(new Set(names).size);
        },
      ),
    );
  });
});
