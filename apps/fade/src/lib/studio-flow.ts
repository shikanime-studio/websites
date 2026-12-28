import { Option, Schema } from "effect";
import { parseHeader } from "effect/http/Cookies";

/**
 * What Fade remembers of someone who is away to sign in with Accounts: a state
 * and a verifier for one time, in a cookie that lasts ten minutes.
 */
export const FLOW_COOKIE = "fade_studio_flow";

const FlowSchema = Schema.Struct({
  state: Schema.NonEmptyString,
  verifier: Schema.NonEmptyString,
  /** Asked from behind a page of Fade, which needs no second Fade. */
  isQuiet: Schema.Boolean,
});
export type Flow = typeof FlowSchema.Type;

const FlowText = Schema.StringFromBase64Url.pipe(
  Schema.decodeTo(Schema.fromJsonString(FlowSchema)),
);
export const writeFlow = Schema.encodeSync(FlowText);
/** The browser has it, so it can be anything by now. */
export const readFlow = Schema.decodeUnknownOption(FlowText);

/** What Accounts answers, or none for what is not an answer of it. */
export const answerAs =
  <S extends Schema.Codec<unknown, unknown>>(schema: S) =>
  async (response: Response): Promise<Option.Option<S["Type"]>> =>
    Schema.decodeUnknownOption(Schema.fromJsonString(schema))(
      await response.text(),
    );

export const readToken = answerAs(
  Schema.Struct({ access_token: Schema.NonEmptyString }),
);

const Maybe = Schema.optional(Schema.NullOr(Schema.String));
const PersonSchema = Schema.Struct({
  sub: Schema.NonEmptyString,
  email: Schema.NonEmptyString,
  name: Maybe,
  picture: Maybe,
});

/** Someone, as every app knows them. */
export const readPerson = async (response: Response) =>
  Option.map(
    await answerAs(PersonSchema)(response),
    ({ sub, email, name, picture }) => ({
      ...{ id: sub, email, name: name ?? email, image: picture ?? null },
    }),
  );

/** One of the cookies that a browser sent. */
export const cookieOf = (
  { headers }: Request,
  name: string,
): string | undefined => parseHeader(headers.get("cookie") ?? "")[name];
