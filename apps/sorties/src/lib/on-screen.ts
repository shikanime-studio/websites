import { Data } from "effect";

/** Whether something was not seen yet, is on the screen, or was left behind. */
export type OnScreen = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Unseen: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Here: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Away: {};
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const OnScreen = Data.taggedEnum<OnScreen>();

/** Where it is, once it is or isn't on the screen. */
export const next = (state: OnScreen, isHere: boolean): OnScreen => {
  if (isHere) return OnScreen.Here();
  return OnScreen.$is("Unseen")(state) ? state : OnScreen.Away();
};
