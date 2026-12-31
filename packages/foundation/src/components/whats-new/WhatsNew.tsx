import type { SiteName } from "@shikanime-studio/sdk/site";
import type { Change } from "../../whats-new/change";
import type { Plan } from "../../whats-new/plan";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Feedback, FeedbackId } from "../feedback/Feedback";
import { News } from "./News";
import { Roadmap, RoadmapId } from "./Roadmap";

/**
 * The page that says what changed in an app, with a picture where one helps,
 * what is coming, and where people say what they think. The last two are beside
 * the news where there is room, and else after them, where the links under the
 * title lead.
 */
export function WhatsNew({
  app,
  changes,
  plans,
}: {
  /** The app around, which the feedback is about. */
  app: SiteName;
  changes: readonly Change[];
  plans: readonly Plan[];
}) {
  const words = useStudioWords();
  return (
    <PageShell>
      <StudioPageHeader lede={words.whatsNewLede} title={words.whatsNew} />
      <nav aria-label={words.whatsNew} className="studio-news-page__ways">
        <a className="studio-news-page__way" href={`#${RoadmapId}`}>
          {words.roadmap}
        </a>
        <a className="studio-news-page__way" href={`#${FeedbackId}`}>
          {words.feedback}
        </a>
      </nav>
      <div className="studio-news-page">
        <News changes={changes} />
        <aside className="studio-news-page__side">
          <Roadmap plans={plans} />
          <Feedback app={app} />
        </aside>
      </div>
    </PageShell>
  );
}
