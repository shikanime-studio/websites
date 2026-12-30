import { Schema } from "effect";

/**
 * One address, and never two: a service may read a comma as the start of
 * another one.
 */
export const Address = Schema.String.check(
  Schema.isMaxLength(254),
  Schema.isPattern(
    /^[^\s@,;:<>()[\]\\"]{1,64}@[^\s@,;:<>()[\]\\"]+\.[^\s@,;:<>()[\]\\".]+$/,
  ),
).pipe(Schema.brand("@shikanime-studio/email/Address"));
// eslint-disable-next-line ts/no-redeclare
export type Address = (typeof Address)["Type"];

/** One email, to one person. Several people each get their own. */
export interface Email {
  readonly to: Address;
  /** One of our own addresses, which the service checks. */
  readonly from: { readonly name: string; readonly email: Address };
  /** Who gets the answer, if not `from`. */
  readonly replyTo?: Address;
  readonly subject: string;
  /** For who reads without pictures and styles. It says the same. */
  readonly text: string;
  readonly html: string;
  /** Where to end these emails: a page that takes a `POST` without a sign-in. */
  readonly unsubscribe?: string;
}
