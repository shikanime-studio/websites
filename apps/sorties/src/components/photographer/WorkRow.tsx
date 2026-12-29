import type { ReactNode } from "react";

/** One shoot: a picture of what it is, its title, and what is known of it. */
export function WorkRow({
  icon,
  title,
  details,
  children,
}: {
  icon: ReactNode;
  title: string;
  details: ReadonlyArray<string | null>;
  /** What stands at the end of the line. */
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span
        className="flex size-9 shrink-0 items-center justify-center"
        style={{ background: "var(--color-background-muted)" }}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-primary truncate text-sm font-semibold">{title}</p>
        <p className="text-secondary truncate text-[11.5px]">
          {details.filter(Boolean).join(" · ")}
        </p>
      </div>
      {children}
    </div>
  );
}
