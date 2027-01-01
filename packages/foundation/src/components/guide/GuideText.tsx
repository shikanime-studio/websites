import type { Spot } from "@shikanime-studio/guide";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useEffect, useRef } from "react";
import { WrittenText } from "./WrittenText";

interface GuideTextProps {
  language: string;
  /** Null when there is no such page. */
  html: string | null;
  spot: Spot.Spot;
}

/** Shows the text from the heading that was asked for, or from its start. */
function useTextAt({ html, spot }: Pick<GuideTextProps, "html" | "spot">) {
  const textRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const { part } = spot;
    const heading = part
      ? textRef.current?.querySelector(`#${CSS.escape(part)}`)
      : null;
    (heading ?? textRef.current)?.scrollIntoView({ block: "start" });
  }, [spot, html]);
  return textRef;
}

/** A page of the guide, from the heading that was asked for. */
export function GuideText({ html, language, spot }: GuideTextProps) {
  const words = useStudioWords();
  const textRef = useTextAt({ html, spot });
  if (html === null) return <EmptyState title={words.guideNone} isCompact />;
  return (
    <div ref={textRef} className="scroll-mt-40">
      <WrittenText html={html} language={language} />
    </div>
  );
}
