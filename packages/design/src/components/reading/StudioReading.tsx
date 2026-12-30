import type { ReactNode } from "react";
import type { StudioPathLevel } from "../navigation/StudioPath";
import type { ReadingGroup, ReadingPage, ReadingPart } from "./reading";
import { LinkProvider } from "@astryxdesign/core/Link";
import { useMemo } from "react";
import { RouterLink } from "../../router/RouterLink";
import { StudioPath } from "../navigation/StudioPath";
import { labelAt, listedParts } from "./reading";
import { ReadingAround } from "./ReadingAround";
import { ReadingBar } from "./ReadingBar";
import { ReadingPages } from "./ReadingPages";
import { ReadingParts } from "./ReadingParts";

export interface StudioReadingProps {
  /** What the list of pages is called, such as "Pages of the guide". */
  label: string;
  /** Every page, in reading order. */
  groups: readonly ReadingGroup[];
  /** The address of the page that is open, as `groups` has it. */
  current: string;
  /** The titles in the text, of which the list has the second and third rank. */
  parts?: readonly ReadingPart[] | undefined;
  /**
   * The pages above this one, where they go deeper than the list shows. They
   * stand on a line under the header, in a wide window.
   */
  above?: readonly StudioPathLevel[];
  /** The page to read before this one. */
  before?: ReadingPage | undefined;
  /** The page to read after this one. */
  after?: ReadingPage | undefined;
  /** The text. */
  children: ReactNode;
}

/**
 * A page that is read, among others: all pages on the left, the text, and its
 * parts on the right. Without the room for them, both lists open from a bar
 * over the text.
 */
export function StudioReading({
  label,
  groups,
  current,
  parts: titles = [],
  above,
  before,
  after,
  children,
}: StudioReadingProps) {
  // The same list for as long as it is the same page.
  const parts = useMemo(() => listedParts(titles), [titles]);
  const name = labelAt(groups, current);
  return (
    <LinkProvider component={RouterLink}>
      {above ? (
        <div className="studio-reading__above">
          <StudioPath current={name} levels={above} />
        </div>
      ) : null}
      <ReadingBar hasParts={parts.length > 0} label={label} name={name} />
      <div
        className="studio-shell studio-reading"
        data-above={above ? "" : undefined}
      >
        <ReadingPages current={current} groups={groups} label={label} />
        <div className="studio-reading__text">
          {children}
          <ReadingAround after={after} before={before} />
        </div>
        {parts.length > 0 ? <ReadingParts parts={parts} /> : null}
      </div>
    </LinkProvider>
  );
}
