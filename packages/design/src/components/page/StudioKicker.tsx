import type { ReactNode } from "react";

/** The label over a title: an index in the signal colour, a line, a name. */
export function StudioKicker({
  index,
  children,
}: {
  /** A number before the label, where parts are counted. */
  index?: string;
  /** The label: a word or two. */
  children: ReactNode;
}) {
  return (
    <p className="studio-label studio-kicker">
      {index ? <span className="studio-kicker__index">{index}</span> : null}
      <span>{children}</span>
    </p>
  );
}
