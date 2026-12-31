import type { Described, DescribedEntry } from "../../lib/reference/types";
import { Fragment } from "react";
import { CommentText } from "./CommentText";
import { ReferenceTable } from "./ReferenceTable";

const columns = ["Name", "Kind", "What it is"];

function Told({
  of,
  told,
}: {
  /** What it is imported from. */
  of: string;
  told: readonly Described[];
}) {
  return (
    <ReferenceTable columns={columns} name={of}>
      {told.map(({ name, kind, summary }) => (
        <tr key={name}>
          <td>
            <code>{name}</code>
          </td>
          <td>{kind}</td>
          <td>
            <CommentText text={summary} />
          </td>
        </tr>
      ))}
    </ReferenceTable>
  );
}

function Untold({ others }: { others: readonly Described[] }) {
  return (
    <details>
      <summary>Also there, without a comment</summary>
      <p>
        {others.map(({ name }, index) => (
          <Fragment key={name}>
            {index > 0 ? ", " : null}
            <code>{name}</code>
          </Fragment>
        ))}
      </p>
    </details>
  );
}

function Entry({ entry: { specifier, exports } }: { entry: DescribedEntry }) {
  const told = exports.filter(({ summary }) => summary !== "");
  const others = exports.filter(({ summary }) => summary === "");
  return (
    <>
      <h3>
        <code>{specifier}</code>
      </h3>
      {told.length > 0 ? <Told of={specifier} told={told} /> : null}
      {others.length > 0 ? <Untold others={others} /> : null}
    </>
  );
}

/** What can be imported from a package. */
export function LibraryReference({
  entries,
}: {
  entries: readonly DescribedEntry[];
}) {
  const files = entries.filter(({ exports }) => exports.length === 0);
  return (
    <>
      <h2 id="reference">Reference</h2>
      <p>
        Made from the code and the comments in it, each time this site is built.
      </p>
      {entries
        .filter(({ exports }) => exports.length > 0)
        .map((entry) => (
          <Entry entry={entry} key={entry.specifier} />
        ))}
      {files.length > 0 ? (
        <>
          <h3>Other files</h3>
          <ul>
            {files.map(({ specifier }) => (
              <li key={specifier}>
                <code>{specifier}</code>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}
