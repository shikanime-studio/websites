import type { StageState } from "../../lib/sortie/sharing";

/** The steps of a sortie, and the one it is at. */
export function Track({
  label,
  steps,
}: {
  label: string;
  steps: ReadonlyArray<{ key: string; label: string; state: StageState }>;
}) {
  return (
    <ol
      aria-label={label}
      className="grid grid-cols-2 gap-x-1 gap-y-4 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none"
    >
      {steps.map((step) => (
        <li
          aria-current={step.state === "current" ? "step" : undefined}
          className="flex flex-col gap-2"
          key={step.key}
        >
          <span className="studio-step" data-state={step.state} />
          <span
            className={
              step.state === "upcoming" ? "text-secondary text-sm" : "text-sm"
            }
          >
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
