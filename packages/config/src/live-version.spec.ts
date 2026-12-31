import * as fc from "fast-check";
import { expect, it } from "vitest";
import { commitIn, stateOf, versionsIn } from "./live-version";

const commit = fc.stringMatching(/^[0-9a-f]{40}$/);
const migrations = fc.array(fc.stringMatching(/^\d{4}_[a-z]{1,9}\.sql$/));
const others = fc.array(fc.option(commit, { nil: undefined }), {
  minLength: 1,
  maxLength: 2,
});

it("reads which versions are live, and which commit each is from", async () => {
  await fc.assert(
    fc.property(fc.uuid(), fc.option(commit, { nil: undefined }), (id, tag) => {
      const deployment = { versions: [{ version_id: id, percentage: 100 }] };
      const version = { id, annotations: { "workers/tag": tag } };
      expect(versionsIn(JSON.stringify(deployment))).toEqual([id]);
      expect(commitIn(JSON.stringify(version))).toBe(tag);
      expect(commitIn(JSON.stringify({ id }))).toBeUndefined();
    }),
  );
});

it("leaves alone what is live as wanted, whatever its database waits for", async () => {
  await fc.assert(
    fc.property(commit, migrations, (wanted, pending) => {
      expect(stateOf({ wanted, live: [wanted], pending })).toBe("live");
    }),
  );
});

it("deploys any other app, but never before its database is ready", async () => {
  await fc.assert(
    fc.property(commit, others, migrations, (wanted, live, pending) => {
      fc.pre(live.some((from) => from !== wanted));
      expect(stateOf({ wanted, live, pending })).toBe(
        pending.length > 0 ? "held back" : "behind",
      );
    }),
  );
});

it("never takes an answer that it can't read for one", async () => {
  await fc.assert(
    fc.property(
      fc.oneof(fc.string(), fc.json(), fc.constant('{"versions":[]}')),
      (answer) => {
        expect(() => versionsIn(answer)).toThrow();
        expect(() => commitIn(answer)).toThrow();
      },
    ),
  );
});
