import type { Prop } from "../../lib/reference/types";
import { CommentText } from "./CommentText";
import { ReferenceTable } from "./ReferenceTable";

const columns = ["Option", "Type", "What it does"];

/** The options of a component, as its code has them. */
export function PropsTable({ props }: { props: readonly Prop[] }) {
  return (
    <ReferenceTable columns={columns} name="Options">
      {props.map(({ name, type, isRequired, start, summary }) => (
        <tr key={name}>
          <td>
            <code>{name}</code>
            {isRequired ? (
              <span className="option__needed">required</span>
            ) : null}
          </td>
          <td>
            <code>{type}</code>
          </td>
          <td>
            <CommentText text={summary} />
            {start ? (
              <span className="option__start">
                Without it: <code>{start}</code>
              </span>
            ) : null}
          </td>
        </tr>
      ))}
    </ReferenceTable>
  );
}
