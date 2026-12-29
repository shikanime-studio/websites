import type { ReactNode } from "react";
import { useId } from "react";

/** Settings of one subject, under its name. */
export function StudioSettingsGroup({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 className="studio-label studio-settings__title" id={id}>
        {title}
      </h2>
      {hint ? <p className="studio-setting__hint">{hint}</p> : null}
      {children}
    </section>
  );
}
