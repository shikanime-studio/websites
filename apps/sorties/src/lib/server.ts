import type { SortieSummary, SortieView } from "./types";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { notSignedIn } from "./errors";
import {
  createSortie,
  getSortieView,
  joinSortie,
  leaveSortie,
  listSorties,
  scheduleSortie,
  syncAvailability,
} from "./service";
import { getSessionUser } from "./session";
import { isShareToken, parseInvitees } from "./sortie";

export interface SessionPayload {
  id: string;
  name: string;
  email: string;
  image: string | null;
  calendarConnected: boolean;
}

const requireUser = Effect.fnUntraced(function* () {
  const user = yield* Effect.promise(() => getSessionUser(getRequest()));
  if (!user) {
    return yield* notSignedIn();
  }
  return user;
});

const run = <A, E>(effect: Effect.Effect<A, E>): Promise<A> =>
  Effect.runPromise(
    effect.pipe(
      Effect.mapError((failure: E) => {
        throw failure instanceof Error ? failure : new Error(String(failure));
      }),
    ),
  );

export const getSessionFn = createServerFn().handler(
  async (): Promise<SessionPayload | null> => getSessionUser(getRequest()),
);

/**
 * An anonymous visitor is not an error: the landing page is what an empty list
 * renders as. Requiring a session here turned every signed-out page load into
 * the error boundary.
 */
export const listSortiesFn = createServerFn().handler(
  async (): Promise<SortieSummary[]> =>
    run(
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => getSessionUser(getRequest()));
        if (!user) {
          return [];
        }
        return yield* Effect.promise(() => listSorties(user.id));
      }),
    ),
);

export const getSortieFn = createServerFn()
  .validator((token: string) => z.string().trim().parse(token))
  .handler(async ({ data: token }): Promise<SortieView | null> => {
    if (!isShareToken(token)) {
      return null;
    }
    const user = await getSessionUser(getRequest());
    return getSortieView(token, user?.id ?? null);
  });

const createInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  note: z.string().trim().max(500).default(""),
  placeName: z.string().trim().max(200).default(""),
  placeQuery: z.string().trim().max(300).default(""),
  placeLat: z.number().finite().min(-90).max(90).nullable().default(null),
  placeLng: z.number().finite().min(-180).max(180).nullable().default(null),
  timezone: z.string().trim().min(1).default("Europe/Paris"),
  horizonStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  horizonDays: z.number().int().min(1).max(60).default(14),
  durationMinutes: z.number().int().min(30).max(720).default(120),
  people: z.string().max(3000).default(""),
});

export const createSortieFn = createServerFn({ method: "POST" })
  .validator(createInputSchema)
  .handler(async ({ data }) =>
    run(
      Effect.gen(function* () {
        const user = yield* requireUser();
        const { invitees } = parseInvitees(data.people);
        return yield* Effect.promise(() =>
          createSortie(
            { id: user.id, name: user.name, email: user.email },
            {
              title: data.title,
              note: data.note,
              placeName: data.placeName,
              placeQuery: data.placeQuery || data.placeName,
              placeLat: data.placeLat,
              placeLng: data.placeLng,
              timezone: data.timezone,
              horizonStart: data.horizonStart,
              horizonDays: data.horizonDays,
              durationMinutes: data.durationMinutes,
              invitees,
            },
          ),
        );
      }),
    ),
  );

export const joinSortieFn = createServerFn({ method: "POST" })
  .validator((token: string) => z.string().trim().parse(token))
  .handler(async ({ data: token }) =>
    run(
      Effect.gen(function* () {
        const user = yield* requireUser();
        return yield* Effect.promise(() =>
          joinSortie(token, {
            id: user.id,
            name: user.name,
            email: user.email,
          }),
        );
      }),
    ),
  );

export const leaveSortieFn = createServerFn({ method: "POST" })
  .validator((id: number) => z.coerce.number().int().positive().parse(id))
  .handler(async ({ data: id }) =>
    run(
      Effect.gen(function* () {
        const user = yield* requireUser();
        yield* Effect.promise(() => leaveSortie(id, user.id));
        return { ok: true };
      }),
    ),
  );

export const syncAvailabilityFn = createServerFn({ method: "POST" })
  .validator((input: { id: number; force?: boolean }) =>
    z
      .object({
        id: z.coerce.number().int().positive(),
        force: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) =>
    run(
      Effect.gen(function* () {
        const user = yield* requireUser();
        return yield* syncAvailability({
          sortieId: data.id,
          requesterId: user.id,
          force: data.force ?? false,
        });
      }),
    ),
  );

export const scheduleSortieFn = createServerFn({ method: "POST" })
  .validator((input: { token: string; startsAt: number }) =>
    z
      .object({
        token: z.string().trim(),
        startsAt: z.number().int().positive(),
      })
      .parse(input),
  )
  .handler(async ({ data }) =>
    run(
      Effect.gen(function* () {
        const user = yield* requireUser();
        return yield* scheduleSortie({
          shareToken: data.token,
          requesterId: user.id,
          startsAt: data.startsAt,
        });
      }),
    ),
  );
