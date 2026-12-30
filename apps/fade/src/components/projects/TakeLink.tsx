import type { LinkToTake } from "../../lib/projects/linked-atoms";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { useNavigate } from "@tanstack/react-router";
import { Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useCallback, useEffect } from "react";
import { useWords } from "../../i18n/messages";
import { takeLinkAtom, takingAtom } from "../../lib/projects/linked-atoms";
import { FirstPlace } from "../../lib/workspace/workspaces";
import { LinkProblem } from "./LinkProblem";

/** Takes in the photos behind a link, for who came here with one. */
export function TakeLink({ link, shared }: LinkToTake) {
  const t = useWords();
  const [taking, take] = useAtom(takeLinkAtom, { mode: "promiseExit" });
  const progress = useAtomValue(takingAtom);
  const navigate = useNavigate();
  const start = useCallback(async () => {
    const exit = await take({ link, shared });
    if (Exit.isFailure(exit)) return;
    const search = { workspace: FirstPlace };
    void navigate({ to: "/", search, replace: true });
  }, [link, shared, navigate, take]);
  useEffect(() => void start(), [start]);
  if (AsyncResult.isFailure(taking) && !taking.waiting) {
    return (
      <div className="mb-8">
        <LinkProblem
          cause={taking.cause}
          link={link}
          onAgain={() => void start()}
        />
      </div>
    );
  }
  return (
    <div className="mb-8">
      <StudioLoading
        label={
          progress
            ? t("link.taking", {
                number: String(progress.done + 1),
                total: String(progress.total),
              })
            : t("link.looking")
        }
      />
    </div>
  );
}
