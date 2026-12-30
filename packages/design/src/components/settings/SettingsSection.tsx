import type { StudioSettingsSection } from "../../settings/sections";
import { useId } from "react";

/** The section on screen, under its name. */
export function SettingsSection({
  section: { title, lede, content },
}: {
  section: StudioSettingsSection;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="studio-settings-section">
      <header>
        <h2 className="studio-settings-section__title" id={id}>
          {title}
        </h2>
        {lede ? <p className="studio-settings-section__lede">{lede}</p> : null}
      </header>
      {content}
    </section>
  );
}
