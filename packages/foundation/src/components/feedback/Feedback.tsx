import type { SiteName } from "@shikanime-studio/sdk/site";
import type { ReactNode } from "react";
import type { Sent } from "../../feedback/use-feedback";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { siteOf } from "@shikanime-studio/sdk/site";
import { useId, useState } from "react";
import { FeedbackForm } from "./FeedbackForm";
import { FeedbackSent } from "./FeedbackSent";

/** Where a page has it, for a link that leads there. */
export const FeedbackId = "feedback";

export interface FeedbackProps {
  /** The app around, which it is about. */
  app: SiteName;
  /** Where Support is, for development. */
  supportSite?: string;
  /** Another title than that of feedback. */
  title?: string;
  /** Another question than what they think of the app. */
  ask?: string;
  /** Another word on the button. */
  sendLabel?: string;
  /** What else there is to fill in, before the message. */
  children?: ReactNode;
  /** Once it has arrived. */
  onSent?: () => void;
}

/**
 * Where people say what they think of an app. What they wrote stays until it
 * has arrived, and then only that is left of the form.
 */
export function Feedback({
  supportSite = siteOf("support"),
  title,
  onSent,
  ...form
}: FeedbackProps) {
  const words = useStudioWords();
  const heading = useId();
  const [sent, setSent] = useState<Sent | null>(null);
  return (
    <section
      aria-labelledby={heading}
      className="studio-feedback"
      id={FeedbackId}
    >
      <h2 className="studio-feedback__title" id={heading}>
        {title ?? words.feedback}
      </h2>
      {sent ? (
        <FeedbackSent {...sent} onAgain={() => setSent(null)} />
      ) : (
        <FeedbackForm
          {...form}
          onSent={(sent) => {
            setSent(sent);
            onSent?.();
          }}
          supportSite={supportSite}
        />
      )}
    </section>
  );
}
