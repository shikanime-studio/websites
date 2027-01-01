import type { Language } from "@shikanime-studio/design/i18n";
import type { Model } from "@shikanime-studio/harness";
import type { Options } from "@shikanime-studio/harness/conversation";
import type { OpenList } from "@shikanime-studio/plugins";
import type { Scope } from "effect";
import type { LucideIcon } from "lucide-react";
import type { MessageKey } from "../../i18n/messages";
import type { Answerer } from "./answerer";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";

/** What a model is opened for. */
export interface OpenOptions {
  readonly language: Language;
  readonly seesPictures?: boolean;
  /** What the program with the assistants of this computer knows too. */
  readonly secret: string | null;
}

/**
 * Something that can answer in Ask. Fade only talks with it in messages of ACP,
 * so it can be in the page, in a worker or in another program.
 */
export interface Answering {
  /** What the choice of a model goes by, so it never changes. */
  readonly id: string;
  /** What the user calls it, where that is not the same in every language. */
  readonly title: MessageKey | undefined;
  readonly name: string;
  readonly icon: LucideIcon;
  readonly order: number;
  /** Is there for one conversation, and goes with its scope. */
  readonly open: (
    answerer: Answerer,
    options: OpenOptions,
  ) => Effect.Effect<Options["model"], Model.ModelFailed, Scope.Scope>;
}

/** What plugins add to, to have something answer in Ask. */
export class AnsweringList extends Context.Service<
  AnsweringList,
  OpenList.OpenList<Answering>
>()("fade/AnsweringList") {}

export const answeringPlugin = (answering: Answering): Plugin.Plugin =>
  Plugin.make({
    id: `fade.answering.${answering.id}`,
    needs: [AnsweringList],
    start: Effect.gen(function* () {
      const list = yield* AnsweringList;
      yield* list.add(answering);
    }),
  });

export const compareAnswering = (a: Answering, b: Answering): number =>
  a.order - b.order;

/** What the settings call it, next to the rendering modules. */
export const answeringSwitch = (id: string): string => `answering.${id}`;
