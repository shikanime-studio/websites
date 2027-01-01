import type { Gate } from "@shikanime-studio/modules";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Duration } from "effect";
import { useEffect, useState } from "react";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { questionIn, whyIn } from "../../lib/live/capability-words";

interface LiveQuestionProps {
  name: string;
  question: Gate.Question;
  onAnswer: (answer: Gate.Answer) => void;
}

const Answers = [
  ["always", "live.always"],
  ["once", "live.once"],
  ["no", "live.no"],
] as const;

const calm = Duration.toMillis(PAGE_POLICY.live.calm);

/**
 * Whether it was there for a moment. A module could have someone press twice
 * where the question comes up, and so answer it for them.
 */
function useCalm(): boolean {
  const [isCalm, setIsCalm] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsCalm(true), calm);
    return () => clearTimeout(timer);
  }, []);
  return isCalm;
}

/** Asks for what a module needs, which waits for the answer. */
export function LiveQuestion({ name, question, onAnswer }: LiveQuestionProps) {
  const t = useWords();
  const isCalm = useCalm();
  const title = questionIn(t, question, name);
  return (
    <div
      aria-label={title}
      className="border-accent flex flex-col gap-2 border p-3"
      role="group"
    >
      <Text type="label">{title}</Text>
      {whyIn(t, question).map((why) => (
        <Text key={why} type="supporting">
          {why}
        </Text>
      ))}
      <div className="flex flex-wrap gap-2">
        {Answers.map(([answer, label]) => (
          <Button
            key={answer}
            isDisabled={!isCalm}
            label={t(label)}
            onClick={() => onAnswer(answer)}
            size="sm"
            variant="secondary"
          />
        ))}
      </div>
    </div>
  );
}
