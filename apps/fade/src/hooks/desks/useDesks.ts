import type { Desk } from "../../lib/desks/desk";
import type { Start } from "../../lib/workspace/layout-atoms";
import { RegistryContext, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { use } from "react";
import { useWords } from "../../i18n/messages";
import { inOrder, lastUsedFirst } from "../../lib/desks/desk";
import { currentDeskAtom, desksAtom } from "../../lib/desks/desk-atoms";
import { filterIn } from "../../lib/library/filter-text";
import { filterAtom } from "../../lib/library/shown-atoms";
import { projectsAtom } from "../../lib/projects/project-atoms";
import { titleOfStart } from "../../lib/workspace/layout-atoms";

/** One with what it is called. */
export interface NamedDesk {
  readonly desk: Desk;
  readonly name: string;
}

/**
 * The workspaces whose project is still there. Until someone gives one a name,
 * it has that of its project, and of the work that it was started for.
 */
function useNamed(): (desks: readonly Desk[]) => readonly NamedDesk[] {
  const t = useWords();
  const startOf = ({ start }: Desk): readonly string[] => {
    const title = start === undefined ? undefined : titleOfStart(start);
    if (title === undefined) return [];
    return [typeof title === "string" ? t(title) : title.name];
  };
  const projects = useAtomValue(projectsAtom);
  const names = new Map(
    AsyncResult.getOrElse(projects, () => []).map(({ id, name }) => [id, name]),
  );
  return (desks) =>
    desks.flatMap((desk) => {
      const project = names.get(desk.project);
      return project === undefined
        ? []
        : [{ desk, name: desk.name ?? [project, ...startOf(desk)].join(", ") }];
    });
}

/** The workspaces, and what can be done with them. */
export function useDesks() {
  const desks = useAtomValue(desksAtom);
  const current = useAtomValue(currentDeskAtom);
  const change = useAtomSet(desksAtom);
  const filter = useAtomSet(filterAtom);
  const registry = use(RegistryContext);
  const navigate = useNavigate();
  const named = useNamed();

  const go = ({ id, project, at }: Desk) => {
    // The address leaves out a filter that is empty, and would keep this one.
    filter(filterIn(at.only ?? ""));
    void navigate({
      to: "/project/{-$project}",
      params: { project },
      search: { ...at, desk: id },
    });
  };
  /** Another one of what is on screen, with other tiles. */
  const start = (place: string, { id, grid }: Start) => {
    change({ _tag: "start", start: id, place, grid });
    const started = registry.get(currentDeskAtom);
    if (started) go(started);
  };
  /** From the one in sight it goes to the one before, or to the projects. */
  const close = ({ id }: Desk) => {
    change({ _tag: "close", id });
    if (id !== current?.id) return;
    const [next] = named(lastUsedFirst(registry.get(desksAtom)));
    if (next) go(next.desk);
    else void navigate({ to: "/" });
  };
  const rename = ({ id }: Desk, name: string) =>
    change({ _tag: "rename", id, name });

  return {
    ...{ current, go, start, close, rename },
    all: named(inOrder(desks)),
    lastUsed: named(lastUsedFirst(desks)),
  };
}
