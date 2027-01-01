import { Icon } from "./Icon";
import { StudioIconButton } from "./StudioIconButton";

const QuestionIcon = () => (
  <Icon>
    <circle cx="8" cy="8" r="6.25" />
    <path d="M6 6.25a2 2 0 1 1 2.75 1.85c-.5.2-.75.5-.75 1.15M8 11.5v.01" />
  </Icon>
);

/**
 * A question mark beside something that its name does not explain. It leads to
 * the page of the guide that does. Its bubble says what that is about.
 */
export function StudioExplain({
  label,
  href,
}: {
  /** What it explains, such as "About Curve". */
  label: string;
  /** The page of the guide, from the heading that tells of it. */
  href: string;
}) {
  return (
    <StudioIconButton
      href={href}
      icon={<QuestionIcon />}
      label={label}
      size="sm"
      variant="ghost"
    />
  );
}
