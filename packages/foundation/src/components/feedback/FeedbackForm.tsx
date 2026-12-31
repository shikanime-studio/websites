import type { Sent } from "../../feedback/use-feedback";
import type { FeedbackProps } from "./Feedback";
import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { longestFeedback } from "@shikanime-studio/support-sdk/feedback";
import { subjectOf } from "../../feedback/subject";
import { useSend, useWriting } from "../../feedback/use-feedback";
import { useOnlineOnly } from "../../use-online-only";
import { FeedbackUser } from "./FeedbackUser";

type FeedbackFormProps = Omit<
  FeedbackProps,
  "title" | "onSent" | "supportSite"
> & {
  onSent: (sent: Sent) => void;
  supportSite: string;
};

/** Who sends it: who is signed in, or an address to answer to. */
function Sender({
  isSending,
  user,
  written,
  setWritten,
}: Pick<ReturnType<typeof useWriting>, "user" | "written" | "setWritten"> & {
  isSending: boolean;
}) {
  const words = useStudioWords();
  return (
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
  );
}

/** What is filled in, for who is signed in and who isn't. */
export function FeedbackForm({
  app,
  ask,
  children,
  onSent,
  sendLabel,
  supportSite,
}: FeedbackFormProps) {
  const words = useStudioWords();
  const onlineOnly = useOnlineOnly();
  const writing = useWriting();
  const { message, setMessage, missing, user, written, setWritten } = writing;
  const sending = useSend({ app, onSent, supportSite });
  const { isSending, problem } = sending;

  return (
    <>
      {children}
      <TextArea
        description={words.feedbackHint}
        isReadOnly={isSending}
        label={ask ?? words.feedbackAsk.replace("{app}", subjectOf(app))}
        onChange={(next) => {
          setMessage(next.slice(0, longestFeedback));
          sending.writeOn();
        }}
        rows={4}
        value={message}
        width="100%"
      />
      <Sender {...{ isSending, user, written, setWritten }} />
      <Button
        isLoading={isSending}
        label={sendLabel ?? words.feedbackSend}
        onClick={() => void sending.submit(writing)}
        variant="secondary"
        width="100%"
        {...(missing !== null && { isDisabled: true, tooltip: missing })}
        {...onlineOnly}
      />
      {problem !== null && (
        <p className="studio-feedback__note" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
