import { readEach } from "@shikanime-studio/app/read-each";
import { Effect, Schema, SchemaTransformation } from "effect";
import { CreateSortieInput, ProfileLink, Role, Status } from "../rpc/contract";
import { isInviteToken } from "./cast";

/**
 * What the server takes from outside. The contract says which fields there are;
 * this says what may be in them, and tidies them.
 */

const { isBetween, isMaxLength, isMinLength, isPattern, makeFilter } = Schema;

const EMAIL =
  /^(?:[\w'+-]+\.)*[\w'+-]*[\w+-]@(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/i;
const SHARE_TOKEN = /^[a-f0-9]{24}$/;
const DATE_AND_TIME = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
const COORDINATES = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/;

/** Text without the spaces around it. */
const line = (longest: number) => Schema.Trim.check(isMaxLength(longest));

const lowered = Schema.Trim.pipe(
  Schema.decode(SchemaTransformation.toLowerCase()),
);
const Email = lowered.check(
  isPattern(EMAIL, { message: "Expected an email address" }),
);

export const Id = Schema.String.check(
  isPattern(/^[\w-]{1,64}$/, { message: "Expected an id" }),
);

/** Free text is fine only while Intl can actually format with it. */
function isTimeZone(value: string): boolean {
  try {
    return Boolean(Intl.DateTimeFormat("en-US", { timeZone: value }));
  } catch {
    return false;
  }
}

export const Latitude = Schema.Finite.check(
  isBetween({ minimum: -90, maximum: 90 }),
);
export const Longitude = Schema.Finite.check(
  isBetween({ minimum: -180, maximum: 180 }),
);

export const ShareToken = Schema.String.check(
  isPattern(SHARE_TOKEN, { message: "Expected the end of a sortie's link" }),
);

export const Handle = lowered.check(
  isPattern(/^[a-z0-9-]{2,48}$/, {
    message: "Expected 2 to 48 letters, digits or dashes",
  }),
);

/** What to know about a sortie. */
export const Notes = line(2000);

export const Guests = Schema.Array(
  Schema.Struct({ name: line(80), email: Email }),
).check(isMaxLength(20));

export const NewSortie = Schema.Struct({
  ...CreateSortieInput.fields,
  shareToken: Schema.optional(ShareToken),
  title: line(120).check(isMinLength(1)),
  description: Notes,
  photographerEmail: Schema.optional(Email),
  photographerHandle: Schema.optional(Handle),
  startsLocal: Schema.optional(
    Schema.Trim.check(
      isPattern(DATE_AND_TIME, {
        message: "Expected YYYY-MM-DD or YYYY-MM-DDTHH:mm",
      }),
    ),
  ),
  locationName: line(200),
  locationAddress: line(300),
  locationLat: Schema.optional(Latitude),
  locationLng: Schema.optional(Longitude),
  timezone: line(64).check(
    makeFilter((zone) => isTimeZone(zone) || "Unknown timezone"),
  ),
  guests: Guests,
});

export const Shoot = Schema.Struct({
  sortieId: Id,
  characters: Schema.Array(
    Schema.Struct({ name: line(80), series: line(80) }),
  ).check(isMaxLength(8)),
  cast: Schema.Array(Schema.Struct({ role: Role, name: line(80) })).check(
    isMaxLength(12),
  ),
});

export const LinkUrl = line(300).check(
  makeFilter((url) => URL.canParse(url) || "Expected a link"),
);

export const Profile = Schema.Struct({
  slug: Handle,
  headline: line(120),
  bio: line(400),
  location: line(120),
  instagram: line(64),
  links: Schema.Array(
    Schema.Struct({
      ...ProfileLink.fields,
      label: line(60),
      url: LinkUrl,
    }),
  ).check(isMaxLength(8)),
  acceptRequests: Schema.Boolean,
});

/** The links kept with a profile. One that cannot be read is left out. */
export const parseLinks: (kept: unknown) => (typeof ProfileLink.Type)[] =
  readEach(ProfileLink);

/** A handle someone typed in the address bar. */
export const HandleText = line(48).check(isMinLength(2));

/** Part of the name of a character. */
export const CharacterQuery = line(80);

export const NewInvite = Schema.Struct({
  sortieId: Id,
  role: Role,
  label: line(80).pipe(Schema.withDecodingDefaultType(Effect.succeed(""))),
  /** How long it can be used. For 0, until it is revoked. */
  days: Schema.Int.check(isBetween({ minimum: 0, maximum: 365 })).pipe(
    Schema.withDecodingDefaultType(Effect.succeed(0)),
  ),
});

export const RevokedInvite = Schema.Struct({ sortieId: Id, inviteId: Id });

export const UsedInvite = Schema.Struct({
  shareToken: ShareToken,
  inviteToken: Schema.String.check(
    makeFilter((token) => isInviteToken(token) || "Bad token"),
  ),
});

export const NewStatus = Schema.Struct({ id: Id, status: Status });

/** Where someone is, as their browser tells it. */
export const Position = Schema.Struct({
  lat: Latitude,
  lng: Longitude,
  accuracy: Schema.optional(
    Schema.Finite.check(isBetween({ minimum: 0, maximum: 100_000 })),
  ),
});

/** What a page sends as it closes, when it can only send a POST. */
export const Stop = Schema.Struct({ stop: Schema.Literal(true) });

/** "48.85,2.35" */
export const CoordinatesText = Schema.String.check(isPattern(COORDINATES)).pipe(
  Schema.decodeTo(
    Schema.Tuple([Schema.Finite, Schema.Finite]),
    SchemaTransformation.transform({
      decode: (text) => {
        const [lat = "", lon = ""] = text.split(",");
        return [Number(lat), Number(lon)] as const;
      },
      encode: ([lat, lon]) => `${String(lat)},${String(lon)}`,
    }),
  ),
);

/** Part of the name of a place. */
export const PlaceQuery = line(120).check(isMinLength(3));

/** What was asked, or an error that says what is wrong with it. */
export const read = <S extends Schema.ConstraintDecoder<unknown>>(
  schema: S,
  input: unknown,
): S["Type"] => Schema.decodeUnknownSync(schema)(input);

/** An id in an address. The router may hand back one that was read already. */
export const readId = (value: unknown): string => read(Id, value);

const PositionText = Schema.FiniteFromString.check(
  Schema.isInt(),
  Schema.isGreaterThanOrEqualTo(0),
);

/** Which file of several, from 0. As with ids, it may be read already. */
export const readPosition = (value: unknown): number =>
  read(PositionText, String(value));
