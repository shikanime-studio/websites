import type { OffReason } from "@shikanime-studio/design";
import type { ReactElement } from "react";
import type { NeededProps } from "../components/attention/Needed";
import type { Lack } from "./lack";
import { createElement } from "react";
import { Needed } from "../components/attention/Needed";
import { useConnection } from "./use-connection";
import { useSignIn } from "./use-sign-in";

/** For each thing that a tool can need, a hook: why it is missing, if it is. */
export type Needs<Need extends string> = Readonly<Record<Need, () => Lack>>;

/** What a tool of any app can need. */
const shared = { connection: useConnection, signIn: useSignIn };
type Shared = keyof typeof shared;

export interface NeedingProps<Need extends string> extends Pick<
  NeededProps,
  "children"
> {
  /**
   * What is in it can't do without this. Of several, the first that is missing
   * is told.
   */
  of: Need | readonly [Need, ...Need[]];
  /** What this tool says of a need, where it has better words. */
  say?: Partial<Record<Need, Partial<OffReason>>>;
}

/**
 * The one place where an app says what its tools can need, next to a connection
 * and a sign-in, which all apps have. A tool names its needs once, and the
 * greyed look and the label follow.
 */
export const needing = <Own extends string = never>(own: Needs<Own>) => {
  type Need = Own | Shared;
  const needs: Needs<Need> = { ...shared, ...own };
  return function Needing({
    of,
    say = {},
    children,
  }: NeedingProps<Need>): ReactElement {
    const named: readonly Need[] = typeof of === "string" ? [of] : of;
    return createElement(Needed, {
      // Other needs are another component, as each has hooks of its own.
      key: named.join(" "),
      needs: named.map((id) => ({ useLack: needs[id], words: say[id] })),
      children,
    });
  };
};
