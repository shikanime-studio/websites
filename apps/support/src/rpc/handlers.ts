import type { SideType } from "@shikanime-studio/support-sdk/contract";
import type { Opened } from "../lib/tickets/tickets";
import { isTooFast } from "@shikanime-studio/flags/pace";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { CurrentUser, Visitor } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Settings } from "@shikanime-studio/std";
import { NoTicket, SupportRpcs } from "@shikanime-studio/support-sdk/contract";
import { env, waitUntil } from "cloudflare:workers";
import { Clock, Effect, Layer } from "effect";
import { accountsLayer } from "../lib/accounts";
import { createD1Database } from "../lib/db";
import { ticketPolicy } from "../lib/policy";
import { telemetry } from "../lib/telemetry";
import {
  accountsIdOf,
  helperIdOf,
  helpers,
  onlyHelper,
} from "../lib/tickets/helpers";
import {
  answerTicket,
  assignTicket,
  listAll,
  listOwn,
  readTicket,
  settleTicket,
} from "../lib/tickets/tickets";
import { tellHelpers, tellOfAssigned, tellWriter } from "../lib/tickets/told";
import { accounts } from "../schema";

const now = Effect.map(Clock.currentTimeMillis, (at) => new Date(at));

const policy = Settings.decided(env)(ticketPolicy);

/** Who answers has not to wait until the others hear of it. */
const later = (
  telling: Effect.Effect<void, never, Layer.Success<typeof accountsLayer>>,
) => {
  waitUntil(
    Effect.runPromise(
      telling.pipe(Effect.provide(Layer.merge(accountsLayer, telemetry))),
    ),
  );
};

/** Who asks, by their id in Accounts, and as what they open a ticket. */
const opening = Effect.fn("opening")(function* (id: string, as: SideType) {
  const { id: userId, name } = yield* CurrentUser;
  const db = createD1Database();
  if (as === "helper") {
    const me = yield* onlyHelper(db, accounts, userId);
    const opened: Opened = { id, as };
    return { db, me: { id: me, name }, opened };
  }
  const me = yield* accountsIdOf(db, accounts, userId);
  if (me === null) return yield* new NoTicket();
  const opened: Opened = { id, as, writer: me };
  return { db, me: { id: me, name }, opened };
});

export const handlersLayer = SupportRpcs.toLayer({
  getPart: () =>
    Effect.gen(function* () {
      const person = yield* Visitor;
      if (person === null) return "visitor" as const;
      const helper = yield* helperIdOf(createD1Database(), accounts, person.id);
      return helper === null ? ("visitor" as const) : ("helper" as const);
      // It only shows a link. The inbox itself says when Accounts is away.
    }).pipe(
      Effect.catchTag("RolesUnknown", () => Effect.succeed("visitor" as const)),
    ),
  listOwnTickets: () =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const db = createD1Database();
      const me = yield* accountsIdOf(db, accounts, id);
      if (me === null) return [];
      const options = yield* policy;
      return yield* Effect.promise(() => listOwn(db, me, options));
    }),
  listTickets: ({ state, whose }) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const db = createD1Database();
      const me = yield* onlyHelper(db, accounts, id);
      const helper = { anyone: undefined, me, nobody: null }[whose];
      const options = yield* policy;
      return yield* Effect.promise(() =>
        listAll(db, { state, helper }, options),
      );
    }),
  getTicket: ({ id, as }) =>
    Effect.gen(function* () {
      const { db, opened } = yield* opening(id, as);
      return (yield* readTicket(db, opened, yield* policy)).ticket;
    }),
  answerTicket: ({ id, as, message }) =>
    Effect.gen(function* () {
      const { db, me, opened } = yield* opening(id, as);
      if (yield* isTooFast(env.FEEDBACK_PACE, me.id)) {
        return yield* new TooFast();
      }
      const { app, helper, writerId } = yield* answerTicket(
        db,
        opened,
        { author: me, message },
        { ...(yield* policy), now: yield* now },
      );
      const about = { id, app, message };
      if (as === "writer") later(tellHelpers(about, helper));
      else if (writerId !== null) later(tellWriter(about, writerId));
    }),
  settleTicket: ({ id, as, state }) =>
    Effect.gen(function* () {
      const { db, opened } = yield* opening(id, as);
      yield* settleTicket(db, opened, state, { now: yield* now });
    }),
  listHelpers: () =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      yield* onlyHelper(createD1Database(), accounts, id);
      return yield* helpers;
    }),
  assignTicket: ({ id, helper }) =>
    Effect.gen(function* () {
      const { db, me } = yield* opening(id, "helper");
      const chosen =
        helper === null
          ? null
          : (yield* helpers).find((one) => one.id === helper);
      // Someone may have given up the role a moment ago.
      if (chosen === undefined) return yield* new NotAuthorized();
      const { app, title } = yield* assignTicket(db, id, chosen, yield* policy);
      if (chosen !== null && chosen.id !== me.id) {
        later(tellOfAssigned({ id, app, message: title }, chosen.id));
      }
    }),
});
