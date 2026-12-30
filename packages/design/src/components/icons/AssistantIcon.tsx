import { Icon } from "./Icon";

/** For an assistant, such as Claude, that uses an app. */
export function AssistantIcon() {
  return (
    <Icon>
      <rect height="7" rx="2" width="11" x="2.5" y="6" />
      <path d="M8 6V3M6 3h2M6 9v1M10 9v1M1 9v1.5M15 9v1.5" />
    </Icon>
  );
}
