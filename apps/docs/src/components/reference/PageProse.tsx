import type { ReactNode } from "react";
import type { Part } from "../../lib/text/page-text";
import { createElement, Fragment, useRef } from "react";
import { useCopyKeys } from "../../hooks/useCopyKeys";
import { useDiagrams } from "../../hooks/useDiagrams";
import { useProseLinks } from "../../hooks/useProseLinks";
import { drawings } from "../../lib/drawings";
import { Example } from "./Example";
import { PropsTable } from "./PropsTable";
import { WrittenText } from "./WrittenText";

function partView(part: Part) {
  switch (part.kind) {
    case "drawing":
      // The build has looked whether it's there.
      return createElement(drawings.get(part.name) ?? Fragment);
    case "example":
      return <Example code={part.code} frame={part.frame} name={part.name} />;
    case "props":
      return <PropsTable props={part.props} />;
    case "text":
      return <WrittenText html={part.html} />;
  }
}

/** The text of a page, whose code, diagrams and links do something. */
export function PageProse({
  parts,
  children,
}: {
  parts: readonly Part[];
  /** What comes after the text. */
  children?: ReactNode;
}) {
  const articleRef = useRef<HTMLElement>(null);
  useCopyKeys(articleRef);
  useDiagrams(articleRef);
  useProseLinks(articleRef);
  return (
    <article className="prose" ref={articleRef}>
      {parts.map((part, index) => (
        // The parts of a page never change places.
        // eslint-disable-next-line react/no-array-index-key
        <Fragment key={index}>{partView(part)}</Fragment>
      ))}
      {children}
    </article>
  );
}
