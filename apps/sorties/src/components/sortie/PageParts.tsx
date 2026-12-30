import type { PartName } from "../../lib/sortie/page-parts";
import type { SortiePart } from "../../lib/sortie/sortie-part";
import { Fragment } from "react";
import { MoreParts } from "./MoreParts";

/** The parts of a sortie one below the other, and what can wait at the end. */
export function PageParts({
  order,
  parts,
}: {
  order: readonly PartName[];
  parts: Readonly<Partial<Record<PartName, SortiePart>>>;
}) {
  const inOrder = order.flatMap((name) => {
    const part = parts[name];
    return part ? [{ name, ...part }] : [];
  });
  return (
    <>
      {inOrder.map(({ name, spot, content }) =>
        spot === "page" ? <Fragment key={name}>{content}</Fragment> : null,
      )}
      <MoreParts of={inOrder.filter(({ spot }) => spot === "more")} />
    </>
  );
}
