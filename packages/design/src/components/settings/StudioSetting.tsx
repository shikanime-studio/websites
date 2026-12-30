import type { ReactNode } from "react";

/** One setting: its name, a line about it, and what sets it. */
export function StudioSetting({
  name,
  hint,
  children,
  below,
}: {
  /** What is set. */
  name: string;
  /** What it changes. */
  hint?: ReactNode;
  /** The field, with its own label hidden. */
  children?: ReactNode;
  /** What needs the whole width: a warning, a question, a text. */
  below?: ReactNode;
}) {
  return (
    <div className="studio-setting">
      <div className="studio-setting__words">
        <span className="studio-setting__name">{name}</span>
        {hint ? <p className="studio-setting__hint">{hint}</p> : null}
      </div>
      {children ? (
        <div className="studio-setting__field">{children}</div>
      ) : null}
      {below ? <div className="studio-setting__below">{below}</div> : null}
    </div>
  );
}
