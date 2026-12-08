import { Data, Effect  } from "effect";
import { family, make } from "effect/reactivity/Atom";
import {
  createSortieFn,
  getSessionFn,
  getSortieFn,
  joinSortieFn,
  leaveSortieFn,
  listSortiesFn,
  scheduleSortieFn,
  syncAvailabilityFn,
} from "./server";

export class ApiError extends Data.TaggedError("ApiError")<{
  message: string;
}> {}

/** Server function errors carry plain messages; surface them as ApiError. */
const fromServerFn = <A>(run: () => Promise<A>): Effect.Effect<A, ApiError> =>
  Effect.tryPromise({
    try: run,
    catch: (cause) =>
      new ApiError({
        message: cause instanceof Error ? cause.message : "Request failed",
      }),
  });

export const sessionAtom = make(fromServerFn(getSessionFn));

export const sortiesAtom = make(fromServerFn(listSortiesFn));

export const sortieAtom = family((token: string) =>
  make(fromServerFn(() => getSortieFn({ data: token }))),
);

export const createSortie = (input: {
  title: string;
  note: string;
  placeName: string;
  placeQuery: string;
  placeLat: number | null;
  placeLng: number | null;
  timezone: string;
  horizonStart: string;
  horizonDays: number;
  durationMinutes: number;
  people: string;
}) => fromServerFn(() => createSortieFn({ data: input }));

export const joinSortie = (token: string) =>
  fromServerFn(() => joinSortieFn({ data: token }));

export const leaveSortie = (id: number) =>
  fromServerFn(() => leaveSortieFn({ data: id }));

export const syncAvailability = (id: number, force = false) =>
  fromServerFn(() => syncAvailabilityFn({ data: { id, force } }));

export const scheduleSortie = (token: string, startsAt: number) =>
  fromServerFn(() => scheduleSortieFn({ data: { token, startsAt } }));
