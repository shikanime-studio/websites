import { Schema } from "effect";
import { Name, Words } from "./internal/words";
import { Permission } from "./permission";

/** More than any module needs. */
const MostNeeds = 20;

/** What a module says of itself, before it starts. */
export const Declaration = Schema.Struct({
  /** Names the module in what is kept of it: letters and digits. */
  id: Name,
  label: Words(40),
  /** What to know about it that its name does not say. */
  hint: Schema.optionalKey(Words(300)),
  /** All that it may ever ask for. */
  needs: Schema.Array(Permission).check(Schema.isMaxLength(MostNeeds)),
});
export type Declaration = typeof Declaration.Type;
