import type { Interval } from "./planner";
import { Context, Effect, Layer, Schema } from "effect";
import {
  FetchHttpClient,
  HttpBody,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";

/** The calendar could not be read or written: the link expired, or Google did not answer. */
// eslint-disable-next-line unicorn/throw-new-error -- TaggedError factory returns the class to extend
export class CalendarUnavailable extends Schema.TaggedError<CalendarUnavailable>()(
  "CalendarUnavailable",
  { cause: Schema.Defect() },
) {}

export interface CalendarEvent extends Interval {
  readonly title: string;
  readonly details: string;
  readonly location: string;
  readonly timeZone: string;
  readonly guests: readonly string[];
}

/** The Google Calendar of the people who linked one. */
export class Calendar extends Context.Service<
  Calendar,
  {
    /** When the owner of a linked account is busy, and nothing else about it. */
    readonly busy: (
      account: LinkedAccount,
      span: Interval,
    ) => Effect.Effect<readonly Interval[], CalendarUnavailable>;
    /** Writes the event, for which Google sends the invitations. */
    readonly create: (
      account: LinkedAccount,
      event: CalendarEvent,
    ) => Effect.Effect<
      { readonly id: string; readonly link: string | null },
      CalendarUnavailable
    >;
  }
>()("@shikanime-studio/sorties/Calendar") {}

export interface LinkedAccount {
  readonly id: string;
  readonly userId: string;
}

const FreeBusy = Schema.Struct({
  calendars: Schema.Struct({
    primary: Schema.Struct({
      // Google answers 200 for a calendar it could not read, with the reason.
      errors: Schema.optional(Schema.Array(Schema.Unknown)),
      busy: Schema.optional(
        Schema.Array(
          Schema.Struct({ start: Schema.String, end: Schema.String }),
        ),
      ),
    }),
  }),
});

const Created = Schema.Struct({
  id: Schema.String,
  htmlLink: Schema.optional(Schema.String),
});

const iso = (instant: number) => new Date(instant).toISOString();

/** Google Calendar at `api`, with the access tokens that `tokenOf` finds. */
export const googleCalendar = (options: {
  readonly api: string;
  readonly tokenOf: (account: LinkedAccount) => Promise<string>;
}) =>
  Layer.effect(
    Calendar,
    Effect.gen(function* () {
      const http = (yield* HttpClient.HttpClient).pipe(
        HttpClient.mapRequest(
          HttpClientRequest.prependUrl(`${options.api}/calendar/v3`),
        ),
        HttpClient.filterStatusOk,
      );
      const post = <S extends Schema.Top>(
        account: LinkedAccount,
        path: string,
        body: unknown,
        answer: S,
      ) =>
        Effect.gen(function* () {
          const token = yield* Effect.tryPromise(() =>
            options.tokenOf(account),
          );
          const response = yield* http.execute(
            HttpClientRequest.post(path).pipe(
              HttpClientRequest.bearerToken(token),
              HttpClientRequest.setBody(HttpBody.jsonUnsafe(body)),
            ),
          );
          return yield* HttpClientResponse.schemaBodyJson(answer)(response);
        }).pipe(
          Effect.timeout("10 seconds"),
          Effect.mapError((cause) => new CalendarUnavailable({ cause })),
        );

      return Calendar.of({
        busy: Effect.fnUntraced(function* (account, span) {
          const answer = yield* post(
            account,
            "/freeBusy",
            {
              timeMin: iso(span.startsAt),
              timeMax: iso(span.endsAt),
              items: [{ id: "primary" }],
            },
            FreeBusy,
          );
          const { errors = [], busy = [] } = answer.calendars.primary;
          if (errors.length > 0) {
            return yield* new CalendarUnavailable({ cause: errors });
          }
          return busy.map(({ start, end }) => ({
            startsAt: Date.parse(start),
            endsAt: Date.parse(end),
          }));
        }),
        create: Effect.fnUntraced(function* (account, event) {
          const answer = yield* post(
            account,
            "/calendars/primary/events?sendUpdates=all",
            {
              summary: event.title,
              description: event.details,
              location: event.location,
              start: {
                dateTime: iso(event.startsAt),
                timeZone: event.timeZone,
              },
              end: { dateTime: iso(event.endsAt), timeZone: event.timeZone },
              attendees: event.guests.map((email) => ({ email })),
            },
            Created,
          );
          return { id: answer.id, link: answer.htmlLink ?? null };
        }),
      });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
