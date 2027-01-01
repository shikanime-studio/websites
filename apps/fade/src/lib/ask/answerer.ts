import type { Messages } from "@shikanime-studio/companion";
import type { Account } from "./accounts";
import type { MakerId } from "./makers";
import { Data } from "effect";

/** Who answers in Ask, as data. */
export type Answerer = Data.TaggedEnum<{
  /** Not known yet. */
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Waiting: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  BuiltIn: {};
  Provider: {
    readonly account: Account;
    readonly model: string;
    readonly name: string;
    /** Nothing when the provider didn't say. */
    readonly seesPictures?: boolean | undefined;
  };
  /** One on the computer, which may not be running now. */
  Assistant: {
    readonly assistant: Messages.AssistantId;
    readonly state: "ready" | "missing" | "away";
  };
  /** The browser can get a model, or not even that. */
  None: { readonly canGet: boolean };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Answerer = Data.taggedEnum<Answerer>();

/** To whom it goes what the answerer is told. Null when it stays here. */
export const makerOf = (answerer: Answerer): MakerId | null => {
  if (answerer._tag === "Provider") return answerer.account.provider;
  return answerer._tag === "Assistant" ? answerer.assistant : null;
};
