import type { MessageKey } from "../../i18n/messages";
import type { Picked } from "../../lib/projects/project-atoms";
import type { Project } from "../../lib/projects/projects";
import { useAtom } from "@effect/atom-react";
import { Cause, Exit, Option } from "effect";
import { useState } from "react";
import { createProjectAtom } from "../../lib/projects/project-atoms";

const reasons: Readonly<Record<string, MessageKey>> = {
  Full: "project.full",
  NothingPicked: "project.gone",
};

interface NewProject {
  /** What is in it from the start. */
  readonly first: Picked | undefined;
  readonly isOfOpen: boolean;
  readonly onMade: (project: Project) => void;
}

/** The name and photos of a project to be, and what makes it. */
export function useNewProject({ first, isOfOpen, onMade }: NewProject) {
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<readonly Picked[]>(first ? [first] : []);
  const [error, setError] = useState<MessageKey | null>(null);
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
      const failure = Option.getOrUndefined(Cause.findErrorOption(exit.cause));
      setError(reasons[failure?._tag ?? ""] ?? "project.failed");
    }
  };

  return {
    ...{ name, setName, suggested, picked, error, isCreating, submit },
    add: (one: Picked) => setPicked((before) => [...before, one]),
    leaveOut: (id: Picked["id"]) =>
      setPicked((before) => before.filter((one) => one.id !== id)),
  };
}
