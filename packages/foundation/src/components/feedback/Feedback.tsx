import type { SiteName } from "@shikanime-studio/sdk/site";
import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { siteOf } from "@shikanime-studio/sdk/site";
import {
  longestFeedback,
  ReplyEmail,
} from "@shikanime-studio/support-sdk/feedback";
import { Exit, Schema } from "effect";
import { useId, useState } from "react";
import { useStudioUser } from "../../auth/use-session";
import { sendFeedbackAt } from "../../feedback/feedback-atoms";
import { subjectOf } from "../../feedback/subject";
import { useFailure } from "../../use-failure";
import { useOnlineOnly } from "../../use-online-only";

/** Where a page has it, for a link that leads there. */
export const FeedbackId = "feedback";

const isAddress = Schema.is(ReplyEmail);

/** What became of what was written last. */
type Outcome =
  | { readonly _tag: "Writing" }
  | { readonly _tag: "Sending" }
  | { readonly _tag: "Sent"; readonly answer: "wanted" | "unwanted" }
  | { readonly _tag: "Failed"; readonly why: string };

/**
 * Where people say what they think of an app. What they wrote stays until it
 * has arrived.
 */
export function Feedback({
  app,
  supportSite = siteOf("support"),
}: {
  /** The app around, which it is about. */
  app: SiteName;
  /** Where Support is, for development. */
  supportSite?: string;
}) {
  const words = useStudioWords();
  const user = useStudioUser();
  const failure = useFailure();
  const onlineOnly = useOnlineOnly();
  const send = useAtomSet(sendFeedbackAt(supportSite), {
    mode: "promiseExit",
  });
  const title = useId();
  const [message, setMessage] = useState("");
  // Theirs is filled in until they write another, or none.
  const [written, setWritten] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome>({ _tag: "Writing" });
  const email = (written ?? user?.email ?? "").trim();
  const replyEmail = isAddress(email) ? email : null;
  const isWrong = email !== "" && replyEmail === null;
  const isSending = outcome._tag === "Sending";

  const submit = async () => {
    setOutcome({ _tag: "Sending" });
    const exit = await send({ payload: { app, message, replyEmail } });
    if (Exit.isSuccess(exit)) {
      setMessage("");
      setOutcome({
        _tag: "Sent",
        answer: replyEmail === null ? "unwanted" : "wanted",
      });
      return;
    }
    const why = failure(exit.cause, () => words.feedbackFull);
    setOutcome({ _tag: "Failed", why });
  };

  return (
    <section
      aria-labelledby={title}
      className="studio-feedback"
      id={FeedbackId}
    >
      <h2 className="studio-feedback__title" id={title}>
        {words.feedback}
      </h2>
      <TextArea
        description={words.feedbackHint}
        isReadOnly={isSending}
        label={words.feedbackAsk.replace("{app}", subjectOf(app))}
        onChange={(next) => {
          setMessage(next.slice(0, longestFeedback));
          setOutcome({ _tag: "Writing" });
        }}
        rows={4}
        value={message}
        width="100%"
      />
      <TextInput
        isReadOnly={isSending}
        label={words.feedbackEmail}
        onChange={setWritten}
        type="email"
        value={written ?? user?.email ?? ""}
        width="100%"
      />
      <Button
        isLoading={isSending}
        label={words.feedbackSend}
        onClick={() => void submit()}
        variant="secondary"
        width="100%"
        {...(isWrong && {
          isDisabled: true,
          tooltip: words.feedbackEmailWrong,
        })}
        {...(message.trim() === "" && {
          isDisabled: true,
          tooltip: words.feedbackEmpty,
        })}
        {...onlineOnly}
      />
      <Note outcome={outcome} />
    </section>
  );
}

/** Whether it arrived, for eyes and for screen readers. */
function Note({ outcome }: { outcome: Outcome }) {
  const words = useStudioWords();
  const said = {
    wanted: words.feedbackSentKnown,
    unwanted: words.feedbackSent,
  } as const;
  return (
    <>
      <p className="studio-feedback__note" role="status">
        {outcome._tag === "Sent" && said[outcome.answer]}
      </p>
      {outcome._tag === "Failed" && (
        <p className="studio-feedback__note" role="alert">
          {outcome.why}
        </p>
      )}
    </>
  );
}
