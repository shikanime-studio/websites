import type { Trouble } from "../../lib/troubles/troubles";
import { Link } from "@astryxdesign/core/Link";
import {
  StudioLeaving,
  TroubleKey,
  TroubleText,
} from "@shikanime-studio/design";
import { useId } from "react";

/** What is wrong in a tile, a line each, with what puts it right beside it. */
export function TroubleList({ troubles }: { troubles: readonly Trouble[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {troubles.map((trouble) => (
        <TroubleLine key={trouble.id} trouble={trouble} />
      ))}
    </ul>
  );
}

function TroubleLine({ trouble }: { trouble: Trouble }) {
  const id = useId();
  const { label, what, help, link, actions } = trouble;
  return (
    <li
      data-trouble
      className="flex min-w-0 flex-wrap items-center justify-between gap-x-3"
    >
      <TroubleKey describedBy={id} label={label} what={what}>
        <TroubleText what={what} {...(help !== undefined && { help })} />
      </TroubleKey>
      {link && (
        <Link color="inherit" hasUnderline href={link.href} size="sm">
          {link.label}
          <StudioLeaving to={link.href} />
        </Link>
      )}
      {actions}
      {/* Hidden, but still read out for the key that it describes. */}
      <span hidden id={id}>
        {what} {help}
      </span>
    </li>
  );
}
