import type { ReactNode } from "react";
import type { PartName } from "../../lib/sortie/page-parts";
import { Fragment } from "react";

/** The parts that a sortie has, one below the other. */
export function PageParts({
  order,
  has,
  parts,
}: {
  order: readonly PartName[];
  /** Which of them are there. One that is not named always is. */
  has: Readonly<Partial<Record<PartName, boolean>>>;
  parts: Readonly<Partial<Record<PartName, ReactNode>>>;
}) {
  return order.map((name) =>
    has[name] === false ? null : <Fragment key={name}>{parts[name]}</Fragment>,
  );
}
