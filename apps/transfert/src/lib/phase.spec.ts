import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { canSend, next, Phase, PhaseEvent, refusalOf } from "./phase";

const problem = fc.constantFrom(
  "tooMany",
  "empty",
  "needsBoites",
  "noRoom",
  "full",
  "studioFull",
  "changed",
  "notAllowed",
  "failed",
);
const access = fc.constantFrom("link", "password");
const phase = fc.oneof(
  fc.constant(Phase.Idle()),
  fc.constant(Phase.Uploading()),
  fc
    .record({ id: fc.stringMatching(/^[a-z0-9]{20}$/), access })
    .map((link) => Phase.Done(link)),
  fc.constant(Phase.Chosen({ problem: null })),
  problem.map((reason) => Phase.Chosen({ problem: { reason } })),
);

const files = fc.array(
  fc.record({ name: fc.string(), size: fc.nat({ max: 1000 }) }),
  { minLength: 1, maxLength: 2 * MaxFiles, size: "max" },
);
const full = files.map((all) =>
  all.map((file) => ({ ...file, size: file.size + 1 })),
);

describe("refusalOf", () => {
  it("lets exactly those through that a link holds", async () => {
    await fc.assert(
      fc.property(fc.oneof(files, full), (all) => {
        expect(refusalOf(all) === null).toBe(
          all.length <= MaxFiles && all.every(({ size }) => size > 0),
        );
      }),
    );
  });

  it("names a file that is empty, when it says so", async () => {
    await fc.assert(
      fc.property(files, (all) => {
        const refusal = refusalOf(all);
        if (refusal?.reason !== "empty") return;
        expect(
          all.some(({ name, size }) => name === refusal.name && size === 0),
        ).toBe(true);
      }),
    );
  });
});

describe("next", () => {
  it("sends what fits, and nothing else, whatever came before", async () => {
    await fc.assert(
      fc.property(phase, files, (from, all) => {
        const chosen = next(from, PhaseEvent.Pick({ files: all }));
        const problem = refusalOf(all);
        expect(chosen).toEqual(Phase.Chosen({ problem }));
        expect(canSend(chosen)).toBe(problem === null);
        expect(next(chosen, PhaseEvent.Send())).toEqual(
          problem ? chosen : Phase.Uploading(),
        );
      }),
    );
  });

  it("is back at the start once every file was left out", async () => {
    await fc.assert(
      fc.property(phase, (from) => {
        expect(next(from, PhaseEvent.Pick({ files: [] }))).toEqual(
          Phase.Idle(),
        );
      }),
    );
  });

  it("lets what failed on the way be sent again", async () => {
    await fc.assert(
      fc.property(
        phase,
        fc.constantFrom("full", "noRoom", "notAllowed", "failed"),
        (from, reason) => {
          const failed = next(from, PhaseEvent.Fail({ reason }));
          expect(failed).toEqual(Phase.Chosen({ problem: { reason } }));
          expect(next(failed, PhaseEvent.Send())).toEqual(Phase.Uploading());
        },
      ),
    );
  });

  it("carries the link, and forgets it on reset or while files wait", async () => {
    await fc.assert(
      fc.property(phase, fc.string(), access, (from, id, access) => {
        expect(next(from, PhaseEvent.LinkReady({ id, access }))).toEqual(
          Phase.Done({ id, access }),
        );
        expect(next(from, PhaseEvent.Wait())).toEqual(Phase.Idle());
        expect(next(from, PhaseEvent.Reset())).toEqual(Phase.Idle());
      }),
    );
  });
});
