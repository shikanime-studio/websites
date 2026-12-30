import type { Outcome } from "@shikanime-studio/transfert-sdk/handover";
import type { Release } from "./releases";
import { askOutcomes } from "@shikanime-studio/foundation/handover";
import { transferUrl } from "@shikanime-studio/transfert-sdk/transfer";
import { Effect, Option, Schema } from "effect";
import { call } from "../../rpc/client";
import { TRANSFERT_SITE } from "../config";
import { makeDatabase } from "../database";
import { withLink } from "./releases";
import { changeRelease } from "./releases-store";

/**
 * The releases whose photos were handed to Transfert, where someone makes the
 * link to them. Each is here until Transfert says what became of it.
 */

const { ask, change } = makeDatabase("fade-handed-over", ["releases"]);

const HandedOverSchema = Schema.Struct({
  /** Of the hand-over. */
  id: Schema.String,
  project: Schema.String,
  /** Of the release in it. */
  number: Schema.Int,
  /** The shared project whose people see the link too, if there is one. */
  shared: Schema.NullOr(Schema.String),
});
type HandedOver = typeof HandedOverSchema.Type;
const read = Schema.decodeUnknownOption(HandedOverSchema);

export const rememberHandedOver = (handed: HandedOver) =>
  change("releases", handed.id, () => handed);

const forget = ({ id }: HandedOver) =>
  ask("releases", "readwrite", (store) => store.delete(id));

const listHandedOver = Effect.map(
  ask("releases", "readonly", (store) => store.getAll()),
  (records) =>
    Array.isArray(records)
      ? records.flatMap((record) => Option.toArray(read(record)))
      : [],
);

type Sent = Extract<Outcome, { readonly _tag: "Sent" }>;

/** Tells the people of a shared project. Answers whether that is done with. */
const tellShared = (
  project: string,
  { number, name }: Release,
  { id, count: photos, expiresAt }: Sent,
) =>
  call((client) =>
    client("keepRelease", {
      project,
      release: { id, number, name, photos, expiresAt },
    }),
  ).pipe(
    Effect.as("told" as const),
    Effect.catchTags({
      NotAllowedInProject: () => Effect.succeed("refused" as const),
      ProjectNotFound: () => Effect.succeed("refused" as const),
      TooMany: () => Effect.succeed("refused" as const),
    }),
    // Such as for who is signed out: it is tried another time.
    Effect.catch((error) =>
      Effect.as(
        Effect.logWarning("The project was not told of a link yet:", error),
        "later" as const,
      ),
    ),
  );

const settleSent = Effect.fnUntraced(function* (
  handed: HandedOver,
  sent: Sent,
) {
  const { id, expiresAt } = sent;
  const link = { id, expiresAt, url: transferUrl(TRANSFERT_SITE, id) };
  const release = yield* changeRelease(handed, (now) => withLink(now, link));
  if (Option.isNone(release) || handed.shared === null) {
    yield* forget(handed);
    return "told";
  }
  const told = yield* tellShared(handed.shared, release.value, sent);
  if (told !== "later") yield* forget(handed);
  return told;
});

/**
 * Puts the links that were made in Transfert with their releases. Answers how
 * that went for each, and with nothing when there is no news.
 */
export const settleHandedOver = Effect.gen(function* () {
  const waiting = yield* listHandedOver;
  if (waiting.length === 0) return [];
  const outcomes = yield* askOutcomes(
    { site: TRANSFERT_SITE, app: "fade" },
    waiting.map(({ id }) => id),
  );
  const settled = yield* Effect.forEach(waiting, (handed) =>
    Effect.gen(function* () {
      const outcome = outcomes.get(handed.id);
      if (outcome?._tag === "Gone") yield* forget(handed);
      return outcome?._tag === "Sent"
        ? [yield* settleSent(handed, outcome)]
        : [];
    }),
  );
  return settled.flat();
});
