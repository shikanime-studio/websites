import type { FeedbackProps } from "../components/feedback/Feedback";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { ReplyEmail } from "@shikanime-studio/support-sdk/feedback";
import { Effect, Match, Schema } from "effect";
import { useState } from "react";
import { useStudioUser } from "../auth/use-session";
import { Task } from "../task";
import { useTask } from "../use-task";
import { sendFeedbackAt } from "./feedback-atoms";

const isAddress = Schema.is(ReplyEmail);

/** What has arrived, and where an answer comes. */
export interface Sent {
  readonly message: string;
  readonly answer: "ticket" | "email" | "nowhere";
  /** The address of their ticket, or null without an account. */
  readonly ticket: string | null;
}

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

/** What is written, and where an answer to it can come. */
export function useWriting() {
  const words = useStudioWords();
  const user = useStudioUser();
  const [message, setMessage] = useState("");
  const [written, setWritten] = useState("");
  const email = user ? user.email : written.trim();
  const replyEmail = isAddress(email) ? email : null;
  const isEmailWrong = !user && email !== "" && replyEmail === null;
  const whyWrong = isEmailWrong ? words.feedbackEmailWrong : null;
  return {
    ...{ user, message, setMessage, written, setWritten, replyEmail },
    /** Why it can't be sent yet, or null. */
    missing: message.trim() === "" ? words.feedbackEmpty : whyWrong,
  };
}

/** Sends what is written, and keeps what became of it. */
export function useSend({
  app,
  onSent,
  supportSite,
}: {
  app: FeedbackProps["app"];
  onSent: (sent: Sent) => void;
  supportSite: string;
}) {
  const refusal = useRefusal();
  const { task, run, forget } = useTask();
  const send = useAtomSet(sendFeedbackAt(supportSite), {
    mode: "promiseExit",
  });

  const submit = ({
    message,
    replyEmail,
    user,
  }: ReturnType<typeof useWriting>) => {
    const asked = { app, message, replyEmail, user: user?.email ?? null };
    const sent = (id: string | null): Sent =>
      id === null
        ? { message, answer: replyEmail ? "email" : "nowhere", ticket: null }
        : { message, answer: "ticket", ticket: `${supportSite}/tickets/${id}` };
    const work = Effect.flatten(Effect.promise(() => send(asked)));
    return run(
      Effect.tap(work, (id) => Effect.sync(() => onSent(sent(id)))),
      refusal,
    );
  };
  return {
    submit,
    isSending: Task.$is("Running")(task),
    problem: Task.$is("Failed")(task) ? task.why : null,
    writeOn: forget,
  };
}
