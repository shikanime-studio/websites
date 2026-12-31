import type { ReactNode } from "react";
import { useId } from "react";

interface TroublePartProps {
  title: string;
  /** Said instead of the rest while there is nothing to list. */
  empty?: string | false;
  /** One level lower where it stands under a title of its own. */
  heading?: "h3" | "h4";
  children: ReactNode;
}

/** One question about Fade, with its answer. */
export function TroublePart({
  title,
  empty,
  heading: Heading = "h3",
  children,
}: TroublePartProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <Heading id={id} className="m-0 font-medium">
        {title}
      </Heading>
      {empty ? <p className="text-secondary m-0 text-xs">{empty}</p> : children}
    </section>
  );
}
