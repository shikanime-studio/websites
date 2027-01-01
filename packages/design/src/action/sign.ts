import { Data } from "effect";

/** How far an action is, as its app knows it. */
export type ActionState = "rest" | "doing" | "done" | "failed";

/** What a button shows of its action, in place of its words. */
export type Sign = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Words: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Ring: {};
  End: { readonly how: "done" | "failed" };
}>;

// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Sign = Data.taggedEnum<Sign>();

/** What happens to a button: its action goes on, or its end was seen. */
export type SignEvent = Data.TaggedEnum<{
  Told: { readonly state: ActionState };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Seen: {};
}>;

// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const SignEvent = Data.taggedEnum<SignEvent>();

const isRing = Sign.$is("Ring");
const isEnd = Sign.$is("End");

function told(sign: Sign, state: ActionState): Sign {
  switch (state) {
    case "doing":
      return isRing(sign) ? sign : Sign.Ring();
    case "rest":
      return isRing(sign) ? Sign.Words() : sign;
    case "done":
    case "failed":
      return isRing(sign) ? Sign.End({ how: state }) : sign;
  }
}

/**
 * The sign after an event, and the same object where nothing changes. An end
 * shows only after a ring: a page that opens long after shows none.
 */
export const next = (sign: Sign, event: SignEvent): Sign =>
  SignEvent.$match(event, {
    Told: ({ state }) => told(sign, state),
    Seen: () => (isEnd(sign) ? Sign.Words() : sign),
  });
