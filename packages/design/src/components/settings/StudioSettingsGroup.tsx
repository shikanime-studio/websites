import type { ReactNode } from "react";
import { useId } from "react";

/** Settings of one subject, under its name. */
export function StudioSettingsGroup({
  title,
  hint,
  level = 2,
  children,
}: {
  /** The subject of the settings in it. */
  title: string;
  /** A sentence under the title. */
  hint?: string;
  /** The rank of the title: 3 in a section of the settings page. */
  level?: 2 | 3;
  /** Most often `StudioSettingsRows`. */
  children: ReactNode;
}) {
  const id = useId();
  const Title = `h${level}` as const;
  return (
    <section aria-labelledby={id}>
      <Title className="studio-label studio-settings__title" id={id}>
        {title}
      </Title>
      {hint ? <p className="studio-setting__hint">{hint}</p> : null}
      {children}
    </section>
  );
}
