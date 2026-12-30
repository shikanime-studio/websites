import { useAtom } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { useNavigate } from "@tanstack/react-router";
import { Exit } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useCallback, useEffect } from "react";
import { useWords } from "../../i18n/messages";
import { openSharedAtom } from "../../lib/projects/project-atoms";
import { firstPlaceOf } from "../../lib/projects/projects";
import { SharedProblem } from "../drive/SharedProblem";

/** Opens the photos of a shared project, for who came here for them. */
export function OpenShared({ id }: { id: string }) {
  const t = useWords();
  const [opening, open] = useAtom(openSharedAtom, { mode: "promiseExit" });
  const navigate = useNavigate();
  const start = useCallback(async () => {
    const exit = await open(id);
    if (Exit.isFailure(exit)) return;
    const search = { workspace: firstPlaceOf(exit.value) };
    void navigate({ to: "/", search, replace: true });
  }, [id, navigate, open]);
  useEffect(() => void start(), [start]);
  if (AsyncResult.isFailure(opening) && !opening.waiting) {
    return (
      <div className="mb-8">
        <SharedProblem cause={opening.cause} onAgain={() => void start()} />
      </div>
    );
  }
  return (
    <div className="mb-8">
      <StudioLoading label={t("shared.opening")} />
    </div>
  );
}
