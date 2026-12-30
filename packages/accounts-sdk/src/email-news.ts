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
  /** Whether Accounts knows that the address is theirs. */
  address: Schema.Literals(["verified", "unverified"]),
});

/** The service for email takes nothing for their address. */
export class AddressRefused extends Schema.TaggedError<AddressRefused>()(
  "AddressRefused",
  {},
) {}

/** The email that turns this on could not go out now. */
export class EmailUnavailable extends Schema.TaggedError<EmailUnavailable>()(
  "EmailUnavailable",
  {},
) {}
