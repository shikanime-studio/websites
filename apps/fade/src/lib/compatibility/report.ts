import type { Finding } from "./checks";
import type { Feature } from "./features";
import { Features } from "./features";

/** What was found, for who helps. In English, whatever Fade is shown in. */
export function reportOf(
  userAgent: string,
  findings: Readonly<Partial<Record<Feature, Finding>>>,
): string {
  const lines = Features.map((feature) => {
    const finding = findings[feature];
    if (!finding) return `${feature}: not known`;
    if (!finding.isWorking) return `${feature}: no (${finding.advice})`;
    const { largestSide } = finding;
    return `${feature}: yes${largestSide ? ` (${largestSide} px)` : ""}`;
  });
  return ["Fade compatibility", `browser: ${userAgent}`, ...lines].join("\n");
}
