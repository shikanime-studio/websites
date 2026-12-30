import type { Plan, Stage } from "../../whats-new/plan";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { plansIn, stages } from "../../whats-new/plan";

/** Where the page has it, for a link that leads there. */
export const RoadmapId = "roadmap";

/** What is being made, and what comes after it. It says no day. */
export function Roadmap({ plans }: { plans: readonly Plan[] }) {
  const words = useStudioWords();
  const titleId = `${RoadmapId}-title`;
  const titleOf: Record<Stage, string> = {
    now: words.roadmapNow,
    next: words.roadmapNext,
  };
  return (
    <section
      aria-labelledby={titleId}
      className="studio-roadmap"
      id={RoadmapId}
    >
      <h2 className="studio-roadmap__title" id={titleId}>
        {words.roadmap}
      </h2>
      {stages.map((stage) => (
        <PlanList
          key={stage}
          plans={plansIn(plans, stage)}
          title={titleOf[stage]}
        />
      ))}
      <p className="studio-roadmap__note">{words.roadmapNote}</p>
    </section>
  );
}

function PlanList({ plans, title }: { plans: readonly Plan[]; title: string }) {
  const language = useLanguage();
  if (plans.length === 0) return null;
  return (
    <section aria-label={title}>
      <h3 className="studio-label">{title}</h3>
      <ul className="studio-roadmap__list">
        {plans.map(({ words }) => (
          <li key={words.en.title}>
            <p className="studio-roadmap__name">{words[language].title}</p>
            <p className="studio-changes__text">{words[language].text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
