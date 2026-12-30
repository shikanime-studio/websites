import type { ReactNode } from "react";

/** One setting: its name, a line about it, and what sets it. */
export function StudioSetting({
  name,
  hint,
  children,
}: {
  /** What is set. */
  name: string;
  /** What it changes. */
  hint?: string;
  /** The field, with its own label hidden. */
  children: ReactNode;
}) {
  return (
    <div className="studio-setting">
      <div>
        <span className="studio-setting__name">{name}</span>
        {hint ? <p className="studio-setting__hint">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}
