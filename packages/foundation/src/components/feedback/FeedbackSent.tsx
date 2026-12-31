import type { Sent } from "../../feedback/use-feedback";
import { Button } from "@astryxdesign/core/Button";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useEffect, useRef } from "react";

/** What is left of the form once it has arrived: what was written. */
export function FeedbackSent({
  answer,
  message,
  onAgain,
  ticket,
}: Sent & {
  /** To write another one. */
  onAgain: () => void;
}) {
  const words = useStudioWords();
  const ref = useRef<HTMLParagraphElement>(null);
  const said = {
    ticket: words.feedbackSentTicket,
    email: words.feedbackSentKnown,
    nowhere: words.feedbackSent,
  } as const;
  // The button that was pressed is gone, and with it where the keyboard was.
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <>
      <blockquote className="studio-feedback__message">{message}</blockquote>
      <p
        className="studio-feedback__note"
        ref={ref}
        role="status"
        tabIndex={-1}
      >
        {said[answer]}
      </p>
      <div className="studio-feedback__ways">
        {ticket !== null && (
          <StudioLeavingButton
            href={ticket}
            label={words.feedbackTicket}
            variant="secondary"
          />
        )}
        <Button label={words.feedbackAgain} onClick={onAgain} variant="ghost" />
      </div>
    </>
  );
}
