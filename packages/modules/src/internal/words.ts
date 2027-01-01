import { Schema } from "effect";

/** What people read, of at most so many characters. */
export const Words = (most: number) =>
  Schema.String.check(Schema.isTrimmed(), Schema.isBetweenLength(1, most));

/** What an author calls something in its code: letters and digits. */
export const Name = Schema.String.check(
  Schema.isPattern(/^[a-z][a-z0-9]*$/i),
  Schema.isMaxLength(40),
  // Such as `constructor`, which every object has already.
  Schema.makeFilter((name) => !(name in {}) || "this name is taken"),
);
