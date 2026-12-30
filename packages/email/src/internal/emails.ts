import type { Email } from "../email";
import { Schema } from "effect";
import * as fc from "fast-check";
import { Address } from "../email";

const asAddress = Schema.decodeUnknownSync(Address);

const word = fc.stringMatching(/^[a-z][a-z0-9]{0,9}$/);

/** Addresses as people have them, for tests. */
export const addresses = fc
  .tuple(word, word, fc.constantFrom("com", "studio", "co.jp"))
  .map(([name, host, end]) => asAddress(`${name}+a@${host}.${end}`));

/** Emails with any text in them, line ends too. */
export const emails: fc.Arbitrary<Email> = fc
  .record({
    to: addresses,
    from: fc.record({ name: fc.string(), email: addresses }),
    subject: fc.string({
      unit: fc.constantFrom("a", " ", "\n", "\r", "é", "写"),
    }),
    text: fc.string(),
    html: fc.string(),
    replyTo: fc.option(addresses, { nil: undefined }),
    unsubscribe: fc.option(fc.webUrl({ validSchemes: ["https"] }), {
      nil: undefined,
    }),
  })
  .map(({ replyTo, unsubscribe, ...email }) => ({
    ...email,
    ...(replyTo === undefined ? {} : { replyTo }),
    ...(unsubscribe === undefined ? {} : { unsubscribe }),
  }));
