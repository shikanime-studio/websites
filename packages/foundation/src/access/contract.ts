import { Schema } from "effect";

/** They did not let this app do it in the other one, or not any more. */
export class NotAllowed extends Schema.TaggedError<NotAllowed>()(
  "NotAllowed",
  {},
) {}

/** Accounts did not renew it. Why is in the logs of the server. */
export class AccountsAway extends Schema.TaggedError<AccountsAway>()(
  "AccountsAway",
  {},
) {}
