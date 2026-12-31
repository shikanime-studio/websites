import { Schema } from "effect";

/** What `wrangler deployments status --json` prints. */
const Deployment = Schema.fromJsonString(
  Schema.Struct({
    versions: Schema.NonEmptyArray(
      Schema.Struct({ version_id: Schema.NonEmptyString }),
    ),
  }),
);

/** What `wrangler versions view --json` prints. */
const Version = Schema.fromJsonString(
  Schema.Struct({
    id: Schema.NonEmptyString,
    annotations: Schema.optional(
      Schema.Struct({ "workers/tag": Schema.optional(Schema.String) }),
    ),
  }),
);

const readDeployment = Schema.decodeUnknownSync(Deployment);
const readVersion = Schema.decodeUnknownSync(Version);

/** The versions that people get now: two, while one takes over from another. */
export const versionsIn = (answer: string): string[] =>
  readDeployment(answer).versions.map(({ version_id }) => version_id);

/** The commit that a version was made from, unless it was deployed by hand. */
export const commitIn = (answer: string): string | undefined =>
  readVersion(answer).annotations?.["workers/tag"];

export interface Found {
  /** The last commit on main that changes the app. */
  readonly wanted: string;
  /** The commits that its live versions were made from. */
  readonly live: readonly (string | undefined)[];
  /** The migrations that its live database waits for. */
  readonly pending: readonly string[];
}

export type State = "live" | "held back" | "behind";

/** Where an app stands. One whose database isn't ready is never deployed. */
export function stateOf({ wanted, live, pending }: Found): State {
  if (live.every((commit) => commit === wanted)) return "live";
  return pending.length > 0 ? "held back" : "behind";
}
