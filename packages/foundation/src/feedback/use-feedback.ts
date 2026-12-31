import type { FeedbackProps } from "../components/feedback/Feedback";
import { useAtomSet } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { ReplyEmail } from "@shikanime-studio/support-sdk/feedback";
import { Exit, Match, Schema } from "effect";
import { useState } from "react";
import { useStudioUser } from "../auth/use-session";
import { useFailure } from "../use-failure";
import { sendFeedbackAt } from "./feedback-atoms";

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
  const failure = useFailure();
  const refusal = useRefusal();
  const send = useAtomSet(sendFeedbackAt(supportSite), {
    mode: "promiseExit",
  });
  const [outcome, setOutcome] = useState<Outcome>({ _tag: "Writing" });

  const submit = async ({
    message,
    replyEmail,
    user,
  }: ReturnType<typeof useWriting>) => {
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
  return {
    submit,
    isSending: outcome._tag === "Sending",
    problem: outcome._tag === "Failed" ? outcome.why : null,
    writeOn: () => {
      setOutcome({ _tag: "Writing" });
    },
  };
}
