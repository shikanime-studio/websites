import type { Picked } from "../../lib/projects/project-atoms";
import type { Project } from "../../lib/projects/projects";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { createProjectAtom } from "../../lib/projects/project-atoms";
import { Projects } from "../../lib/sharing/sharing-atoms";
import { Client } from "../../rpc/client";
import { useChange } from "../sharing/useChange";
import { useWhy } from "../useWhy";
import { useNewShoot } from "./useNewShoot";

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
  const shoot = useNewShoot();
  const makeShoot = useAtomSet(Client.mutation("makeShoot"), {
    mode: "promiseExit",
  });
  const { change, isChanging: isSharing } = useChange();
  // The same one when it is tried again, so that there is one shoot.
  const [shared] = useState(() => crypto.randomUUID());
  const suggested = picked[0]?.name ?? "";
  const called = name.trim() || suggested;
  const isReady = shoot.isOn ? called !== "" : picked.length > 0;

  /** Puts the shoot on the server, and says so when it can't. */
  const share = () =>
    change(
      () =>
        makeShoot({
          payload: { id: shared, name: called, shoot: shoot.shoot },
          reactivityKeys: Projects,
        }),
      { TooMany: "sharing.tooMany" },
      "sharing.makeFailed",
    );

  const submit = async () => {
    if (!isReady || isCreating || isSharing) return;
    setError(null);
    if (shoot.isOn && !(await share())) return;
    const exit = await create({
      ...{ name: called, picked, isOfOpen },
      ...(shoot.isOn && { shared }),
    });
    if (Exit.isSuccess(exit)) onMade(exit.value);
    else if (!Cause.hasInterruptsOnly(exit.cause)) {
      setError(why(exit.cause, t("project.failed")));
    }
  };

  return {
    ...{ name, setName, suggested, picked, error, submit, shoot, isReady },
    isCreating: isCreating || isSharing,
    add: (one: Picked) => setPicked((before) => [...before, one]),
    leaveOut: (id: Picked["id"]) =>
      setPicked((before) => before.filter((one) => one.id !== id)),
  };
}
