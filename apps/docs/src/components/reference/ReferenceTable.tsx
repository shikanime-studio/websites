import type { ReactNode } from "react";

/**
 * A table of what is read from the code. Its box is that of the tables in a
 * text: it scrolls when they are too wide, also with a keyboard.
 */
export function ReferenceTable({
  name,
  columns,
  children,
}: {
  /** What it is a table of, for who can't see it. */
  name: string;
  columns: readonly string[];
  children: ReactNode;
}) {
  return (
    <div
      aria-label={name}
      className="prose__table"
      role="group"
      // It scrolls, and the arrow keys only do that once it is in hand.
      // eslint-disable-next-line a11y/plain-tabindex
      tabIndex={0}
    >
      <table className="reference-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
