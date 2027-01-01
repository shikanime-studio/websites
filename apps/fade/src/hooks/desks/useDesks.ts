import type { Desk } from "../../lib/desks/desk";
import type { Start } from "../../lib/workspace/layout-atoms";
import { RegistryContext, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { use } from "react";
import { useWords } from "../../i18n/messages";
import { inOrder, lastUsedFirst } from "../../lib/desks/desk";
import { currentDeskAtom, desksAtom } from "../../lib/desks/desk-atoms";
import { keepCopies } from "../../lib/desks/desk-copies";
import { filterIn } from "../../lib/library/filter-text";
import { filterAtom } from "../../lib/library/shown-atoms";
import { projectsAtom } from "../../lib/projects/project-atoms";
import { titleOfStart } from "../../lib/workspace/layout-atoms";
import { middleAt } from "../../lib/workspace/middle-address";

/** One with what it is called. */
export interface NamedDesk {
  readonly desk: Desk;
  /** By itself, also among others of the same project. */
  readonly name: string;
  /** What is over the note about it: its own name, or that of its project. */
  readonly title: string;
  /** What is done there: with all photos or one, and the work it is for. */
  readonly note: string;
}

/**
 * The workspaces whose project is still there. Until someone gives one a name,
 * it has that of its project, and of the work that it was started for.
 */
function useNamed() {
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
  const noteOf = (desk: Desk) => {
    const middle = middleAt(desk.at.workspace, desk.at.photos);
    const seen = t(middle === "all" ? "photos.all" : "desk.onePhoto");
    return [seen, ...startOf(desk)].join(", ");
  };
  const named = (desks: readonly Desk[]): readonly NamedDesk[] =>
    desks.flatMap((desk) => {
      const project = names.get(desk.project);
      if (project === undefined) return [];
      const name = desk.name ?? [project, ...startOf(desk)].join(", ");
      const title = desk.name ?? project;
      return [{ desk, name, title, note: noteOf(desk) }];
    });
  return { named, isWaiting: AsyncResult.isInitial(projects) };
}

const addressOf = ({ id, project, at }: Desk) => ({
  ...({ to: "/project/{-$project}", params: { project } } as const),
  search: { ...at, desk: id },
});

const isEditor = ({ pathname }: { pathname: string }) =>
  pathname.startsWith("/project/");

/** The workspaces, and what can be done with them. */
export function useDesks() {
  const desks = useAtomValue(desksAtom);
  const current = useAtomValue(currentDeskAtom);
  const change = useAtomSet(desksAtom);
  const filter = useAtomSet(filterAtom);
  const registry = use(RegistryContext);
  const router = useRouter();
  const navigate = useNavigate();
  const { named, isWaiting } = useNamed();

  /** Other pages have none in sight, though the last one is still open. */
  const isInSight = ({ id }: Desk) =>
    id === current?.id && isEditor(router.latestLocation);
  const go = (desk: Desk) => {
    // The address leaves out a filter that is empty, and would keep this one.
    filter(filterIn(desk.at.only ?? ""));
    void navigate(addressOf(desk));
  };
  /** Another one of what is on screen, with other tiles. */
  const start = (place: string, { id, grid }: Start) => {
    change({ _tag: "start", start: id, place, grid });
    const started = registry.get(currentDeskAtom);
    if (started) go(started);
  };
  const before = (from: Desk) =>
    named(lastUsedFirst(registry.get(desksAtom))).find(
      ({ desk }) => desk.id !== from.id,
    )?.desk;
  /** To the one before, or to the projects without any. */
  const goBack = (from: Desk) => {
    const next = before(from);
    return next ? go(next) : void navigate({ to: "/" });
  };
  const close = (desk: Desk) => {
    change({ _tag: "close", id: desk.id });
    keepCopies(registry.get(desksAtom));
    if (isInSight(desk)) return goBack(desk);
    if (desk.id !== current?.id) return;
    // Another page stays where it is, and leads back to the one before.
    const next = before(desk);
    if (next) change({ _tag: "enter", project: next.project, asked: next.id });
  };
  /** In a window of its own, and no longer in this one. */
  const moveOut = (desk: Desk) => {
    const { href } = router.buildLocation(addressOf(desk));
    if (!window.open(href, "_blank", "popup")) return false;
    if (isInSight(desk)) goBack(desk);
    return true;
  };
  const rename = ({ id }: Desk, name: string) =>
    change({ _tag: "rename", id, name });

  return {
    ...{ current, isWaiting, go, start, close, moveOut, rename },
    all: named(inOrder(desks)),
    lastUsed: named(lastUsedFirst(desks)),
  };
}
