import type { Trouble } from "../../lib/troubles/troubles";
import { TroubleText, WarningIcon } from "@shikanime-studio/design";

/** What is wrong, and what helps, in the place that it is about. */
export function TroubleList({ troubles }: { troubles: readonly Trouble[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {troubles.map(({ id, what, help, link, actions }) => (
        <li key={id} className="grid grid-cols-[auto_1fr] gap-2">
          <span className="mt-0.5">
            <WarningIcon />
          </span>
          <TroubleText
            what={what}
            link={link}
            actions={actions}
            {...(help !== undefined && { help })}
          />
        </li>
      ))}
    </ul>
  );
}
