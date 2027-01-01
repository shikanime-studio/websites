import type { Language } from "@shikanime-studio/design/i18n";
import * as ModuleGuides from "@shikanime-studio/guide/modules";
import { Effect, Option } from "effect";
import { family, make } from "effect/reactivity/Atom";

/** The guide that was written for a module, in a language. */
export const moduleGuideAtom = family((language: Language) =>
  family((guide: string) =>
    make(
      Option.match(ModuleGuides.find(guide, language), {
        onNone: () => Effect.succeed(null),
        onSome: (found) =>
          Effect.map(ModuleGuides.read(found), ({ html }) => ({
            html,
            language: found.language,
          })),
      }),
    ),
  ),
);
