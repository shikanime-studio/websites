import { Duration, Option, Predicate, Schema } from "effect";
import { findInside } from "./inside";

/**
 * Cloudflare gives nothing more for free, to anyone, for now. It is no failure
 * of who asks or of what they asked for, so any call can meet it.
 */
export class OutOfCapacity extends Schema.TaggedError<OutOfCapacity>()(
  "OutOfCapacity",
  {
    /** When it works again, in milliseconds, or null where nobody knows. */
    until: Schema.NullOr(Schema.Finite),
  },
  { httpApiStatus: 503 },
) {
  /** An error of a page keeps only its message on the way to the browser. */
  override get message(): string {
    return this.until === null
      ? "The service is out of capacity"
      : `The service is out of capacity until ${new Date(this.until).toISOString()}`;
  }
}

/** Free limits that start again each day, in the words of D1 and Workers AI. */
const daily = /free tier daily row (?:read|write) limit|daily free allocation/i;
/** Those that end only when something is deleted. */
const lasting = /maximum account storage limit|exceeded maximum DB size/i;
const own = /service is out of capacity(?: until (\S+))?$/;

const Day = Duration.toMillis(Duration.days(1));

/** The free limits of Cloudflare all start again at midnight UTC. */
export const nextDay = (now: number): number =>
  (Math.floor(now / Day) + 1) * Day;

const untilOf = (iso: string | undefined): number | null => {
  const at = Date.parse(iso ?? "");
  return Number.isNaN(at) ? null : at;
};

const inWords = (words: string, now: number): OutOfCapacity | null => {
  const said = own.exec(words);
  if (said) return new OutOfCapacity({ until: untilOf(said[1]) });
  if (daily.test(words)) return new OutOfCapacity({ until: nextDay(now) });
  return lasting.test(words) ? new OutOfCapacity({ until: null }) : null;
};

const decode = Schema.decodeUnknownOption(OutOfCapacity);

const seen = (thrown: unknown, now: number): OutOfCapacity | null => {
  if (typeof thrown === "string") return inWords(thrown, now);
  if (!Predicate.isObject(thrown)) return null;
  if (thrown instanceof OutOfCapacity) return thrown;
  const { message }: { message?: unknown } = thrown;
  return (
    Option.getOrNull(decode(thrown)) ??
    (typeof message === "string" ? inWords(message, now) : null)
  );
};

/**
 * Finds in what was thrown that a free limit was reached, however often it was
 * wrapped, and also once it was sent from a server.
 */
export const capacityIn = (
  thrown: unknown,
  now: number,
): OutOfCapacity | null => findInside(thrown, (error) => seen(error, now));

const encode = Schema.encodeSync(OutOfCapacity);

/** The one answer of a server that has nothing left to give. */
export const capacityAnswer = (met: OutOfCapacity, now: number): Response =>
  Response.json(encode(met), {
    status: 503,
    headers: {
      "cache-control": "no-store",
      ...(met.until === null
        ? {}
        : {
            "retry-after": String(
              Math.max(1, Math.ceil((met.until - now) / 1000)),
            ),
          }),
    },
  });
