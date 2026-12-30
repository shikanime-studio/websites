import { Icon } from "./Icon";

/** The triangle of everything that warns, in the yellow of the theme. */
export function WarningIcon() {
  return (
    <span className="studio-warning-icon">
      <Icon>
        <path d="M8 2.25 14.25 13.5H1.75Z" />
        <path d="M8 6.5v3.25M8 11.75v.01" />
      </Icon>
    </span>
  );
}
