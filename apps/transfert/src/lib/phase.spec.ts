import { MaxFiles } from "@shikanime-studio/transfert-sdk/transfer";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { canSend, Phase, reduce, refusalOf } from "./phase";

const problem = fc.constantFrom(
  "tooMany",
  "empty",
  "tooLarge",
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
  fc.record(
    {
      name: fc.string(),
      size: fc.nat({ max: 1000 }),
      revision: fc.uuid(),
    },
    { requiredKeys: ["name", "size"] },
  ),
  { minLength: 1, maxLength: 2 * MaxFiles, size: "max" },
);
const full = files.map((all) =>
  all.map((file) => ({ ...file, size: file.size + 1 })),
);

describe("refusalOf", () => {
  it("lets exactly those through that a link holds", async () => {
    await fc.assert(
      fc.property(fc.oneof(files, full), fc.nat(100_000), (all, maxBytes) => {
        // What stays in Boites is not sent, so it can be of any size.
        const total = all
          .filter(({ revision }) => revision === undefined)
          .reduce((sum, { size }) => sum + size, 0);
        expect(refusalOf(all, maxBytes) === null).toBe(
          all.length <= MaxFiles &&
            all.every(({ size }) => size > 0) &&
            total <= maxBytes,
        );
      }),
    );
  });

  it("names a file that is empty, when it says so", async () => {
    await fc.assert(
      fc.property(files, fc.nat(100_000), (all, maxBytes) => {
        const refusal = refusalOf(all, maxBytes);
        if (refusal?.reason !== "empty") return;
        expect(
          all.some(({ name, size }) => name === refusal.name && size === 0),
        ).toBe(true);
      }),
    );
  });
});

describe("reduce", () => {
  it("sends what fits, and nothing else, whatever came before", async () => {
    await fc.assert(
      fc.property(phase, files, fc.nat(100_000), (from, all, maxBytes) => {
        const chosen = reduce(from, { _tag: "pick", files: all, maxBytes });
        const problem = refusalOf(all, maxBytes);
        expect(chosen).toEqual(Phase.Chosen({ problem }));
        expect(canSend(chosen)).toBe(problem === null);
        expect(reduce(chosen, { _tag: "send" })).toEqual(
          problem ? chosen : Phase.Uploading(),
        );
      }),
    );
  });

  it("is back at the start once every file was left out", async () => {
    await fc.assert(
      fc.property(phase, fc.nat(), (from, maxBytes) => {
        expect(reduce(from, { _tag: "pick", files: [], maxBytes })).toEqual(
          Phase.Idle(),
        );
      }),
    );
  });

  it("lets what failed on the way be sent again", async () => {
    await fc.assert(
      fc.property(
        phase,
        fc.constantFrom("full", "notAllowed", "failed"),
        (from, reason) => {
          const failed = reduce(from, { _tag: "fail", reason });
          expect(failed).toEqual(Phase.Chosen({ problem: { reason } }));
          expect(reduce(failed, { _tag: "send" })).toEqual(Phase.Uploading());
        },
      ),
    );
  });

  it("carries the link, and forgets it on reset or while files wait", async () => {
    await fc.assert(
      fc.property(phase, fc.string(), access, (from, id, access) => {
        expect(reduce(from, { _tag: "linkReady", id, access })).toEqual(
          Phase.Done({ id, access }),
        );
        expect(reduce(from, { _tag: "wait" })).toEqual(Phase.Idle());
        expect(reduce(from, { _tag: "reset" })).toEqual(Phase.Idle());
      }),
    );
  });
});
