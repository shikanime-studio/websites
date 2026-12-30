import type { ReactElement } from "react";
import type { NeededProps } from "../components/attention/Needed";
import { createElement } from "react";
import { Needed } from "../components/attention/Needed";

/** For each thing that a tool can need, a hook: why it is missing, if it is. */
export type Needs<Need extends string> = Readonly<
  Record<Need, NeededProps["useReason"]>
>;

export interface NeedingProps<Need extends string> extends Pick<
  NeededProps,
  "children"
> {
  /** What is in it can't do without this. */
  of: Need;
}

/**
 * The one place where an app says what its tools can need. A tool names its need
 * once, and the greyed look, the label and the line behind the warning sign all
 * follow.
 */
export const needing = <Need extends string>(needs: Needs<Need>) =>
  function Needing({ of, children }: NeedingProps<Need>): ReactElement {
    // Another need is another component, as each has hooks of its own.
    return createElement(Needed, {
      id: of,
      key: of,
      useReason: needs[of],
      children,
    });
  };
