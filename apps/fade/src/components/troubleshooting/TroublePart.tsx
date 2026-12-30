import type { ReactNode } from "react";
import { useId } from "react";

interface TroublePartProps {
  title: string;
  /** Said instead of the rest while there is nothing to list. */
  empty?: string | false;
  children: ReactNode;
}

/** One question about Fade, with its answer. */
export function TroublePart({ title, empty, children }: TroublePartProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h3 id={id} className="m-0 text-xs font-medium">
        {title}
      </h3>
      {empty ? <p className="text-xs text-secondary m-0">{empty}</p> : children}
    </section>
  );
}
