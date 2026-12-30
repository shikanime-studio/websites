import type { ReactNode } from "react";
import type { sections } from "../../data/sections";

/** A part of the front page as tall as the window, under its own title. */
export function Section({
  id,
  className = "",
  children,
}: {
  id: (typeof sections)[number]["id"];
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={`section ${className}`.trim()}
      data-section
      id={id}
    >
      <div className="studio-shell section__inner">{children}</div>
    </section>
  );
}
