import type { ReactNode } from "react";
import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** One thing that is checked, in words. */
export interface SaidCheck {
  readonly key: string;
  readonly state: "done" | "making" | "missing";
  readonly text: ReactNode;
}

const icons = { done: Check, making: LoaderCircle, missing: CircleAlert };
const words = {
  done: "market.done",
  making: "market.checking",
  missing: "market.missing",
} as const;

/** What was checked about a module, and what is still wrong with it. */
export function CheckList({ checks }: { checks: readonly SaidCheck[] }) {
  const t = useWords();
  return (
    <section className="border-border flex flex-col gap-1 border p-3">
      <h2 className="studio-label m-0">{t("market.checks")}</h2>
      <ul
        aria-label={t("market.checks")}
        aria-live="polite"
        className="m-0 flex list-none flex-col gap-1 p-0 text-sm"
      >
        {checks.map(({ key, state, text }) => {
          const Icon = icons[state];
          return (
            <li key={key} className="flex gap-2">
              <Icon
                aria-label={t(words[state])}
                className={`mt-0.5 h-4 w-4 shrink-0 ${state === "missing" ? "text-primary" : ""}`}
                role="img"
              />
              <span className="min-w-0 flex-1">{text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
