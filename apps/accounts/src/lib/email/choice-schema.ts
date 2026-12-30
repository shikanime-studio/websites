import { languages } from "@shikanime-studio/design/i18n/languages";
import { Schema } from "effect";

const state = Schema.Literals(["on", "off"]);
const language = Schema.Literals(languages.map(({ code }) => code));

/** What someone chooses, with the language of the page they do it on. */
export const EmailNewsChoiceSchema = Schema.Struct({ state, language });
export type EmailNewsChoice = (typeof EmailNewsChoiceSchema)["Type"];

export const EmailNewsSchema = Schema.Struct({
  state,
  /** Null while they never chose. */
  language: Schema.NullOr(language),
  /** Why no email can go to them now. */
  obstacle: Schema.NullOr(Schema.Literals(["no service", "no address"])),
});
