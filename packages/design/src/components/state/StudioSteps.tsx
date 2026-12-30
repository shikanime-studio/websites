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
    <ol aria-label={label} className="studio-steps">
      {steps.map((step) => (
        <li
          aria-current={step.state === "current" ? "step" : undefined}
          data-state={step.state}
          key={step.key}
        >
          <span className="studio-step" data-state={step.state} />
          <span>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}
