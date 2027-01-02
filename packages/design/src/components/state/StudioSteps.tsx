import { StudioLongList } from "../list/StudioLongList";

export interface StudioStep {
  key: string;
  label: string;
  state: "done" | "current" | "upcoming";
}

/** The steps from a start to an end, and the one it is at. */
export function StudioSteps({
  label,
  steps,
}: {
  /** What moves along the steps, for who listens to the page. */
  label: string;
  /** In the order they are taken. */
  steps: readonly StudioStep[];
}) {
  return (
    <StudioLongList
      aria-label={label}
      as="ol"
      className="studio-steps"
      items={steps}
      keyOf={(step) => step.key}
    >
      {(step, place) => (
        <li
          {...place}
          aria-current={step.state === "current" ? "step" : undefined}
          data-state={step.state}
        >
          <span className="studio-step" data-state={step.state} />
          <span>{step.label}</span>
        </li>
      )}
    </StudioLongList>
  );
}
