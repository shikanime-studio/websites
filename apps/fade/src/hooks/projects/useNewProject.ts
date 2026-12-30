import type { Picked } from "../../lib/projects/project-atoms";
import type { Project } from "../../lib/projects/projects";
import { useAtom } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { createProjectAtom } from "../../lib/projects/project-atoms";
import { useWhy } from "../useWhy";

interface NewProject {
  /** What is in it from the start. */
  readonly first: Picked | undefined;
  readonly isOfOpen: boolean;
  readonly onMade: (project: Project) => void;
}

/** The name and photos of a project to be, and what makes it. */
export function useNewProject({ first, isOfOpen, onMade }: NewProject) {
  const t = useWords();
  const why = useWhy();
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<readonly Picked[]>(first ? [first] : []);
  const [error, setError] = useState<string | null>(null);
  const [{ waiting: isCreating }, create] = useAtom(createProjectAtom, {
    mode: "promiseExit",
  });
  const suggested = picked[0]?.name ?? "";

  const submit = async () => {
    if (picked.length === 0 || isCreating) return;
    setError(null);
    const exit = await create({
      ...{ name: name.trim() || suggested, picked, isOfOpen },
    });
    if (Exit.isSuccess(exit)) onMade(exit.value);
    else if (!Cause.hasInterruptsOnly(exit.cause)) {
      setError(why(exit.cause, t("project.failed")));
    }
  };

  return {
    ...{ name, setName, suggested, picked, error, isCreating, submit },
    add: (one: Picked) => setPicked((before) => [...before, one]),
    leaveOut: (id: Picked["id"]) =>
      setPicked((before) => before.filter((one) => one.id !== id)),
  };
}
