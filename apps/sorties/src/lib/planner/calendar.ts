import type { CalendarTroubleType } from "@shikanime-studio/sorties-sdk/contract";
import type { CalendarPolicy } from "../policy";
import type { Interval } from "./planner";
import { CalendarTrouble } from "@shikanime-studio/sorties-sdk/contract";
import { Context, Effect, Layer, Schema } from "effect";
import {
  FetchHttpClient,
  HttpBody,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";

/** The calendar could not be read or written, and what kind of trouble it is. */
export class CalendarUnavailable extends Schema.TaggedError<CalendarUnavailable>()(
  "CalendarUnavailable",
  { trouble: CalendarTrouble, cause: Schema.Defect() },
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

/** How Google says no: in its older words, its newer ones, or both. */
const Refusal = Schema.Struct({
  error: Schema.Struct({
    errors: Schema.optional(
      Schema.Array(Schema.Struct({ reason: Schema.optional(Schema.String) })),
    ),
    details: Schema.optional(
      Schema.Array(Schema.Struct({ reason: Schema.optional(Schema.String) })),
    ),
  }),
});

const troubles: ReadonlyMap<string, CalendarTroubleType> = new Map([
  ["insufficientPermissions", "refused"],
  ["ACCESS_TOKEN_SCOPE_INSUFFICIENT", "refused"],
  ["notACalendarUser", "absent"],
  ["accessNotConfigured", "closed"],
  ["SERVICE_DISABLED", "closed"],
]);

/** Why Google said no, from its answer. */
const refusal = Effect.fnUntraced(function* (
  response: HttpClientResponse.HttpClientResponse,
) {
  const reasons = yield* HttpClientResponse.schemaBodyJson(Refusal)(
    response,
  ).pipe(
    Effect.map(({ error: { errors = [], details = [] } }) =>
      [...errors, ...details].flatMap(({ reason }) => reason ?? []),
    ),
    Effect.orElseSucceed((): string[] => []),
  );
  const known = reasons.flatMap((reason) => troubles.get(reason) ?? []);
  return new CalendarUnavailable({
    trouble: known[0] ?? (response.status === 401 ? "expired" : "unreachable"),
    cause: { status: response.status, reasons },
  });
});

const Created = Schema.Struct({
  id: Schema.String,
  htmlLink: Schema.optional(Schema.String),
});

const iso = (instant: number) => new Date(instant).toISOString();

interface GoogleOptions extends Pick<CalendarPolicy, "patience"> {
  readonly api: string;
  readonly tokenOf: (account: LinkedAccount) => Promise<string>;
}

/** Asks Google something in the name of `account`, and reads the answer. */
const posting =
  ({ api, tokenOf, patience }: GoogleOptions, client: HttpClient.HttpClient) =>
  <S extends Schema.Top>(
    account: LinkedAccount,
    path: string,
    body: unknown,
    answer: S,
  ) =>
    Effect.gen(function* () {
      const token = yield* Effect.tryPromise({
        try: () => tokenOf(account),
        catch: (cause) =>
          new CalendarUnavailable({ trouble: "expired", cause }),
      });
      const response = yield* client.execute(
        HttpClientRequest.post(`${api}/calendar/v3${path}`).pipe(
          HttpClientRequest.bearerToken(token),
          HttpClientRequest.setBody(HttpBody.jsonUnsafe(body)),
        ),
      );
      if (response.status < 200 || response.status >= 300) {
        return yield* Effect.flatMap(refusal(response), Effect.fail);
      }
      return yield* HttpClientResponse.schemaBodyJson(answer)(response);
    }).pipe(
      Effect.timeout(patience),
      Effect.mapError((cause) =>
        cause instanceof CalendarUnavailable
          ? cause
          : new CalendarUnavailable({ trouble: "unreachable", cause }),
      ),
    );
type Post = ReturnType<typeof posting>;

const readBusy = (post: Post) =>
  Effect.fnUntraced(function* (account: LinkedAccount, span: Interval) {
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
      return yield* new CalendarUnavailable({
        trouble: "unreachable",
        cause: errors,
      });
    }
    return busy.map(({ start, end }) => ({
      startsAt: Date.parse(start),
      endsAt: Date.parse(end),
    }));
  });

/** An event as Google takes it. */
const eventBody = (event: CalendarEvent) => ({
  summary: event.title,
  description: event.details,
  location: event.location,
  start: { dateTime: iso(event.startsAt), timeZone: event.timeZone },
  end: { dateTime: iso(event.endsAt), timeZone: event.timeZone },
  attendees: event.guests.map((email) => ({ email })),
});

const createEvent =
  (post: Post) => (account: LinkedAccount, event: CalendarEvent) =>
    Effect.map(
      post(
        account,
        "/calendars/primary/events?sendUpdates=all",
        eventBody(event),
        Created,
      ),
      ({ id, htmlLink }) => ({ id, link: htmlLink ?? null }),
    );

/** Google Calendar at `api`, with the access tokens that `tokenOf` finds. */
export const googleCalendar = (options: GoogleOptions) =>
  Layer.effect(
    Calendar,
    Effect.map(HttpClient.HttpClient, (client) => {
      const post = posting(options, client);
      return Calendar.of({ busy: readBusy(post), create: createEvent(post) });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
