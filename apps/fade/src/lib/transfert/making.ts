import type { Common } from "@shikanime-studio/foundation/failure";
import type { SendStep } from "@shikanime-studio/foundation/sending/files";
import type { Recipient } from "@shikanime-studio/transfert-sdk/recipients";
import type { Cause } from "effect";
import type { LinkFailure } from "./failures";
import { Data } from "effect";

type LinkCause = Cause.Cause<LinkFailure | Common>;
type Recipients = readonly (typeof Recipient)["Type"][];

/** A link that has all its photos. */
export interface ReadyLink {
  readonly id: string;
  /** The whole address. */
  readonly url: string;
  readonly hasPassword: boolean;
  /** Who it was emailed to, and how that went. */
  readonly recipients: Recipients;
}

/** Where someone is on the way from chosen photos to a link. */
export type Making = Data.TaggedEnum<{
  /** They say what the link is. With why there was none the last time. */
  Writing: { readonly cause: LinkCause | null };
  Working: { readonly step: SendStep };
  Ready: { readonly link: ReadyLink };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Making = Data.taggedEnum<Making>();

/** What moves someone on. */
export type MakingEvent = Data.TaggedEnum<{
  Start: { readonly step: SendStep };
  Progress: { readonly step: SendStep };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Stop: {};
  Fail: { readonly cause: LinkCause };
  Finish: { readonly link: ReadyLink };
  /** Emails were tried again. */
  Email: { readonly recipients: Recipients };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const MakingEvent = Data.taggedEnum<MakingEvent>();

/** What was heard last of each address. */
const heardOf = (before: Recipients, told: Recipients): Recipients => {
  const last = new Map(told.map((one) => [one.address, one]));
  return before.map((one) => last.get(one.address) ?? one);
};

/** Every event leads to a state. What comes after a stop changes nothing. */
export const next = (state: Making, event: MakingEvent): Making => {
  const whileWorking = (to: Making) =>
    Making.$is("Working")(state) ? to : state;
  return MakingEvent.$match(event, {
    Start: ({ step }) => Making.Working({ step }),
    Progress: ({ step }) => whileWorking(Making.Working({ step })),
    Stop: () => whileWorking(Making.Writing({ cause: null })),
    Fail: ({ cause }) => whileWorking(Making.Writing({ cause })),
    Finish: ({ link }) => whileWorking(Making.Ready({ link })),
    Email: ({ recipients }) =>
      Making.$is("Ready")(state)
        ? Making.Ready({
            link: {
              ...state.link,
              recipients: heardOf(state.link.recipients, recipients),
            },
          })
        : state,
  });
};
