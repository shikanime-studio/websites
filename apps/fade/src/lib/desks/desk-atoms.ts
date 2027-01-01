import type { Part } from "@shikanime-studio/design/tiles/grid";
import type { WriteContext } from "effect/reactivity/Atom";
import type { Desk, Desks } from "./desk";
import { Equal } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { systemStamp } from "../edits/edits";
import { settingsAtom } from "../settings";
import { deskOf, makeDesk, tooMany, used } from "./desk";
import { forgetDesk, isOfDesks, keepDesk, readDesks } from "./kept-desks";

const keptAtom = keepAlive(
  writable(
    (get): Desks => {
      const hear = ({ key }: StorageEvent) => {
        if (isOfDesks(key)) get.setSelf(readDesks());
      };
      globalThis.window?.addEventListener("storage", hear);
      get.addFinalizer(() =>
        globalThis.window?.removeEventListener("storage", hear),
      );
      return readDesks();
    },
    (ctx, desks: Desks) => ctx.setSelf(desks),
  ),
);

/** The id of the one in sight. Another window can close it. */
const currentIdAtom = keepAlive(make<string | null>(null));

/** The workspace in sight, if the photos on screen are of a project. */
export const currentDeskAtom = make(
  (get): Desk | null => get(keptAtom).get(get(currentIdAtom) ?? "") ?? null,
);

export type DeskAction =
  /** A project came on screen: to the workspace asked for, or to its own. */
  | {
      readonly _tag: "enter";
      readonly project: string;
      readonly asked?: string | undefined;
    }
  /** Photos that are of no project came on screen. */
  | { readonly _tag: "leave" }
  /** The address of one changed. */
  | { readonly _tag: "follow"; readonly id: string; readonly at: Desk["at"] }
  /** Another one for what is on screen, with its tiles like this. */
  | {
      readonly _tag: "start";
      readonly start: string;
      readonly place: string;
      readonly grid: Part;
    }
  | { readonly _tag: "arrange"; readonly place: string; readonly grid: Part }
  /** Nothing gives it the name of its project again. */
  | { readonly _tag: "rename"; readonly id: string; readonly name: string }
  | { readonly _tag: "close"; readonly id: string }
  /** A project was deleted. */
  | { readonly _tag: "forget"; readonly project: string };

type Context = WriteContext<unknown>;

function keep(ctx: Context, desk: Desk) {
  const desks = ctx.get(keptAtom);
  if (Equal.equals(desks.get(desk.id), desk)) return;
  keepDesk(desk);
  ctx.set(keptAtom, new Map(desks).set(desk.id, desk));
}

function forget(ctx: Context, gone: readonly Desk[]) {
  if (gone.length === 0) return;
  const desks = new Map(ctx.get(keptAtom));
  for (const { id } of gone) {
    forgetDesk(id);
    desks.delete(id);
  }
  ctx.set(keptAtom, desks);
}

/** Puts one in sight. When there are too many, others go for it. */
function goTo(ctx: Context, desk: Desk) {
  keep(ctx, used(ctx.get(keptAtom), desk, systemStamp));
  ctx.set(currentIdAtom, desk.id);
  forget(ctx, tooMany(ctx.get(keptAtom), PAGE_POLICY.desks.most));
}

function enter(ctx: Context, project: string, asked: string | undefined) {
  const known = deskOf(ctx.get(keptAtom), project, asked);
  const { grids = {} } = ctx.get(settingsAtom);
  goTo(ctx, known ?? makeDesk({ project, at: {}, grids }, systemStamp));
}

function changeOne(ctx: Context, id: string, change: (desk: Desk) => Desk) {
  const desk = ctx.get(keptAtom).get(id);
  if (desk) keep(ctx, change(desk));
}

/** All of them. Every change goes through here, so each is kept at once. */
export const desksAtom = writable(
  (get) => get(keptAtom),
  (ctx, action: DeskAction) => {
    const current = ctx.get(currentDeskAtom);
    switch (action._tag) {
      case "enter":
        return enter(ctx, action.project, action.asked);
      case "leave":
        return ctx.set(currentIdAtom, null);
      case "follow":
        return changeOne(ctx, action.id, (desk) => ({
          ...desk,
          at: action.at,
        }));
      case "start": {
        if (!current) return;
        const { project, at, grids } = current;
        const { start, place, grid } = action;
        const all = { ...grids, [place]: grid };
        const desk = makeDesk({ project, at, start, grids: all }, systemStamp);
        return goTo(ctx, desk);
      }
      case "arrange": {
        if (!current) return;
        const grids = { ...current.grids, [action.place]: action.grid };
        return keep(ctx, { ...current, grids });
      }
      case "rename":
        return changeOne(ctx, action.id, ({ name: _, ...desk }) => {
          const name = action.name.trim();
          return name ? { ...desk, name } : desk;
        });
      case "close": {
        const desk = ctx.get(keptAtom).get(action.id);
        return forget(ctx, desk ? [desk] : []);
      }
      case "forget":
        return forget(
          ctx,
          [...ctx.get(keptAtom).values()].filter(
            ({ project }) => project === action.project,
          ),
        );
    }
  },
);

/** Whether the window with all of them is open. */
export const isShowingDesksAtom = make(false);
