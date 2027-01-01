import { Schema } from "effect";
import { ParamName } from "../plugin";

/** What an author calls something, for people to read. */
export const Words = (most: number) =>
  Schema.String.check(Schema.isTrimmed(), Schema.isBetweenLength(1, most));

/** What an author tells at length, as plain text: a paragraph a line. */
export const Paragraphs = Words(2000);

/** What an author calls something in its code. */
export const Name = Schema.String.check(
  Schema.isPattern(ParamName),
  Schema.isMaxLength(40),
  // Such as `constructor`, which every object has already.
  Schema.makeFilter((name) => !(name in {}) || "this name is taken"),
);
