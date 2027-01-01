import type { Picked } from "../../lib/projects/project-atoms";
import type { Project } from "../../lib/projects/projects";
import { useAtomSet } from "@effect/atom-react";
import { Task } from "@shikanime-studio/foundation/task";
import { useTask } from "@shikanime-studio/foundation/use-task";
import { Cause, Effect } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { useCameraAtom } from "../../lib/camera/camera-atoms";
import { createProjectAtom, isCamera } from "../../lib/projects/project-atoms";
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
  const { run, task } = useTask();
  const isCreating = Task.$is("Running")(task);
  const create = useAtomSet(createProjectAtom, { mode: "promiseExit" });
  const connect = useAtomSet(useCameraAtom);
  const suggested = picked[0]?.name ?? "";

  const submit = async () => {
    if (picked.length === 0 || isCreating) return;
    const asked = { name: name.trim() || suggested, picked, isOfOpen };
    const made = Effect.flatten(Effect.promise(() => create(asked))).pipe(
      Effect.tap((project) =>
        Effect.sync(() => {
          if (picked.some(isCamera)) connect("on");
          onMade(project);
        }),
      ),
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.interrupt
          : Effect.fail(why(cause, t("project.failed"))),
      ),
    );
    await run(made, (said) => said);
  };

  return {
    ...{ name, setName, suggested, picked, isCreating, submit },
    error: Task.$is("Failed")(task) ? task.why : null,
    add: (one: Picked) => setPicked((before) => [...before, one]),
    leaveOut: (id: Picked["id"]) =>
      setPicked((before) => before.filter((one) => one.id !== id)),
  };
}
