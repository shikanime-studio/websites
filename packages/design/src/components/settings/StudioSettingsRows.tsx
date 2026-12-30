import type { ReactNode } from "react";

/** Settings one under the other, in a frame, with a line between them. */
export function StudioSettingsRows({
  label,
  children,
}: {
  /** Names the frame to who listens to the page, where no title does. */
  label?: string;
  /** One `StudioSetting` for each, or a `StudioSettingWay`. */
  children: ReactNode;
}) {
  return (
    <div
      className="studio-settings-rows"
      {...(label === undefined ? {} : { "aria-label": label, role: "group" })}
    >
      {children}
    </div>
  );
}
