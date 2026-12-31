import { Schema } from "effect";

/**
 * A photoshoot is a shared project with characters, and people who each do
 * something on the day. What someone does there says nothing of what they may do
 * in the project: that is their role in it.
 */

/** What someone does on a shoot. */
export const ShootTaskSchema = Schema.Literals([
  "photographer",
  "cosplayer",
  "assistant",
]);
export type ShootTask = typeof ShootTaskSchema.Type;

/** The most characters on a shoot, and the most people. */
export const MostOnShoot = 50;

const ShootName = Schema.Trim.check(
  Schema.isPattern(/\S/, { message: "Expected a name" }),
  Schema.isMaxLength(200),
);

/** Each once, in the order that they were written. */
export const CharactersSchema = Schema.Array(ShootName).check(
  Schema.isMaxLength(MostOnShoot),
  Schema.makeFilter(
    (names) =>
      new Set(names).size === names.length || "Expected each character once",
  ),
);

export const ShootPersonSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  task: ShootTaskSchema,
  /** Their id in Accounts, once they are in the project. */
  person: Schema.NullOr(Schema.String),
});
export type ShootPerson = typeof ShootPersonSchema.Type;

export const ShootSchema = Schema.Struct({
  characters: Schema.Array(Schema.String),
  people: Schema.Array(ShootPersonSchema),
});
export type Shoot = typeof ShootSchema.Type;

/** What looks like an address. Whether it is one shows when they sign in. */
export const EmailSchema = Schema.Trim.check(
  Schema.isPattern(/^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/, {
    message: "Expected an email address",
  }),
  Schema.isMaxLength(254),
);

/** With an address they are invited to the project too, to look at it. */
export const NewShootPersonSchema = Schema.Struct({
  name: ShootName,
  task: ShootTaskSchema,
  email: Schema.NullOr(EmailSchema),
});
export type NewShootPerson = typeof NewShootPersonSchema.Type;

export const NewShootSchema = Schema.Struct({
  /** What its maker does there. */
  task: ShootTaskSchema,
  characters: CharactersSchema,
  people: Schema.Array(NewShootPersonSchema).check(
    // Its maker is one of them.
    Schema.isMaxLength(MostOnShoot - 1),
  ),
});
export type NewShoot = typeof NewShootSchema.Type;
