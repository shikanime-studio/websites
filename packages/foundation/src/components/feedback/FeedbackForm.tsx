import type { FeedbackProps } from "./Feedback";
import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import {
  longestFeedback,
  ReplyEmail,
} from "@shikanime-studio/support-sdk/feedback";
import { Exit, Match, Schema } from "effect";
import { useState } from "react";
import { useStudioUser } from "../../auth/use-session";
import { sendFeedbackAt } from "../../feedback/feedback-atoms";
import { subjectOf } from "../../feedback/subject";
import { useFailure } from "../../use-failure";
import { useOnlineOnly } from "../../use-online-only";
import { FeedbackUser } from "./FeedbackUser";

const isAddress = Schema.is(ReplyEmail);

/** What has arrived, and where an answer comes. */
export interface Sent {
  readonly message: string;
  readonly answer: "ticket" | "email" | "nowhere";
  /** The address of their ticket, or null without an account. */
  readonly ticket: string | null;
}

/** What became of what was written last. */
type Outcome =
  | { readonly _tag: "Writing" }
  | { readonly _tag: "Sending" }
  | { readonly _tag: "Failed"; readonly why: string };

/** The words for what only this can meet. */
function useRefusal() {
  const words = useStudioWords();
  return Match.typeTags<
    { _tag: "FeedbackFull" } | { _tag: "SenderUnknown" },
    string
  >()({
    FeedbackFull: () => words.feedbackFull,
    SenderUnknown: () => words.feedbackSenderUnknown,
  });
}

/** What is filled in, for who is signed in and who isn't. */
export function FeedbackForm({
  app,
  ask,
  children,
  onSent,
  sendLabel,
  supportSite,
}: Omit<FeedbackProps, "title" | "onSent" | "supportSite"> & {
  onSent: (sent: Sent) => void;
  supportSite: string;
}) {
  const words = useStudioWords();
  const user = useStudioUser();
  const failure = useFailure();
  const refusal = useRefusal();
  const onlineOnly = useOnlineOnly();
  const send = useAtomSet(sendFeedbackAt(supportSite), {
    mode: "promiseExit",
  });
  const [message, setMessage] = useState("");
  const [written, setWritten] = useState("");
  const [outcome, setOutcome] = useState<Outcome>({ _tag: "Writing" });
  const email = user ? user.email : written.trim();
  const replyEmail = isAddress(email) ? email : null;
  const isSending = outcome._tag === "Sending";

  const submit = async () => {
    setOutcome({ _tag: "Sending" });
    const exit = await send({
      ...{ app, message, replyEmail },
      user: user?.email ?? null,
    });
    if (Exit.isFailure(exit)) {
      setOutcome({ _tag: "Failed", why: failure(exit.cause, refusal) });
      return;
    }
    const id = exit.value;
    onSent(
      id === null
        ? { message, answer: replyEmail ? "email" : "nowhere", ticket: null }
        : { message, answer: "ticket", ticket: `${supportSite}/tickets/${id}` },
    );
  };

  /** Why it can't be sent yet, or null. */
  const missing =
    message.trim() === ""
      ? words.feedbackEmpty
      : !user && email !== "" && replyEmail === null
        ? words.feedbackEmailWrong
        : null;

  return (
    <>
      {children}
      <TextArea
        description={words.feedbackHint}
        isReadOnly={isSending}
        label={ask ?? words.feedbackAsk.replace("{app}", subjectOf(app))}
        onChange={(next) => {
          setMessage(next.slice(0, longestFeedback));
          setOutcome({ _tag: "Writing" });
        }}
        rows={4}
        value={message}
        width="100%"
      />
      <div className="studio-feedback__who">
        {user ? (
          <FeedbackUser user={user} />
        ) : (
          <TextInput
            isReadOnly={isSending}
            label={words.feedbackEmail}
            onChange={setWritten}
            type="email"
            value={written}
            width="100%"
          />
        )}
      </div>
      <Button
        isLoading={isSending}
        label={sendLabel ?? words.feedbackSend}
        onClick={() => void submit()}
        variant="secondary"
        width="100%"
        {...(missing !== null && { isDisabled: true, tooltip: missing })}
        {...onlineOnly}
      />
      {outcome._tag === "Failed" && (
        <p className="studio-feedback__note" role="alert">
          {outcome.why}
        </p>
      )}
    </>
  );
}
