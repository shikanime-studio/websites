import { Schema } from "effect";

/** What a sender can say of a link besides its files. */

/** How many days a link can last, from when it is made or changed. */
export const LifetimesInDays = [1, 3, 7, 30] as const;
export const LifetimeSchema = Schema.Literals(LifetimesInDays);
export type Lifetime = (typeof LifetimeSchema)["Type"];

/** For who does not choose. */
export const USUAL_LIFETIME: Lifetime = 7;

export const MAX_TITLE_LENGTH = 200;
export const MAX_MESSAGE_LENGTH = 2000;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_LENGTH = 128;

const TitleSchema = Schema.String.check(Schema.isMaxLength(MAX_TITLE_LENGTH));
const MessageSchema = Schema.String.check(
  Schema.isMaxLength(MAX_MESSAGE_LENGTH),
);
export const PasswordSchema = Schema.String.check(
  Schema.isMinLength(MIN_PASSWORD_LENGTH),
  Schema.isMaxLength(MAX_PASSWORD_LENGTH),
);

/** What a sender says of a link besides its files. */
export const DetailsSchema = Schema.Struct({
  /** Empty when only the names of the files say what they are. */
  title: TitleSchema,
  message: MessageSchema,
  /** Null when the link is all it takes. */
  password: Schema.NullOr(PasswordSchema),
  days: LifetimeSchema,
});
export type Details = (typeof DetailsSchema)["Type"];

export const usualDetails: Details = {
  title: "",
  message: "",
  password: null,
  days: USUAL_LIFETIME,
};

/** The same for a link that is there. What is left out stays as it is. */
export const DetailsChangeSchema = Schema.Struct({
  title: Schema.optional(TitleSchema),
  message: Schema.optional(MessageSchema),
  password: Schema.optional(Schema.NullOr(PasswordSchema)),
  /** Counted from now. */
  days: Schema.optional(LifetimeSchema),
});
export type DetailsChange = (typeof DetailsChangeSchema)["Type"];
