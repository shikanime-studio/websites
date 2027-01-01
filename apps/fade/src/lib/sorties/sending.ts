import type { Common } from "@shikanime-studio/foundation/failure";
import type { SendStep } from "@shikanime-studio/foundation/sending/files";
import type { SortieChoice } from "@shikanime-studio/sorties-sdk/files";
import type { Cause } from "effect";
import type { SortieFailure } from "./failures";
import { Data } from "effect";

type SendCause = Cause.Cause<SortieFailure | Common>;

/** Where someone is on the way from chosen photos to a sortie. */
export type Sending = Data.TaggedEnum<{
  /** With why they did not arrive the last time. */
  Choosing: { readonly cause: SendCause | null };
  Working: { readonly step: SendStep };
  Sent: { readonly sortie: SortieChoice };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Sending = Data.taggedEnum<Sending>();

/** What moves someone on. */
export type SendingEvent = Data.TaggedEnum<{
  Start: { readonly step: SendStep };
  Progress: { readonly step: SendStep };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Stop: {};
  Fail: { readonly cause: SendCause };
  Finish: { readonly sortie: SortieChoice };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const SendingEvent = Data.taggedEnum<SendingEvent>();

/** Every event leads to a state. What comes after a stop changes nothing. */
export const next = (state: Sending, event: SendingEvent): Sending => {
  const whileWorking = (to: Sending) =>
    Sending.$is("Working")(state) ? to : state;
  return SendingEvent.$match(event, {
    Start: ({ step }) => Sending.Working({ step }),
    Progress: ({ step }) => whileWorking(Sending.Working({ step })),
    Stop: () => whileWorking(Sending.Choosing({ cause: null })),
    Fail: ({ cause }) => whileWorking(Sending.Choosing({ cause })),
    Finish: ({ sortie }) => whileWorking(Sending.Sent({ sortie })),
  });
};
