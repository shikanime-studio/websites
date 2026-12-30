import type { OpenList } from "@shikanime-studio/plugins";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { MessageKey } from "../../i18n/messages";
import type { FileItem } from "./fs";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";

export interface ViewerProps {
  readonly fileItem: FileItem;
}

/** Shows some of the files, in the middle of the window. */
export interface Viewer {
  readonly id: string;
  readonly title: MessageKey;
  readonly icon: LucideIcon;
  /** Of those that take a file, the one with the lowest shows it. */
  readonly order: number;
  /** Fade is of no use without the one for photos. */
  readonly isAlwaysOn: boolean;
  readonly shows: (file: FileItem) => boolean;
  readonly Show: ComponentType<ViewerProps>;
}

/** What there is to show files with. */
export class ViewerList extends Context.Service<
  ViewerList,
  OpenList.OpenList<Viewer>
>()("fade/ViewerList") {}

export const viewerPlugin = (viewer: Viewer): Plugin.Plugin =>
  Plugin.make({
    id: `fade.viewer.${viewer.id}`,
    needs: [ViewerList],
    start: Effect.gen(function* () {
      const viewers = yield* ViewerList;
      yield* viewers.add(viewer);
    }),
  });

/** What the settings call it, next to the rendering modules. */
export const switchOf = ({ id }: Viewer): string => `viewer.${id}`;

export const compareViewers = (a: Viewer, b: Viewer): number =>
  a.order - b.order;

export const viewerOf = (
  viewers: readonly Viewer[],
  file: FileItem,
): Viewer | undefined => viewers.find((viewer) => viewer.shows(file));

/** Those that Fade comes with, put here by the page that shows files. */
export const ownViewersAtom = keepAlive(make<readonly Viewer[]>([]));
