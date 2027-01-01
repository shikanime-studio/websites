import type { MessageKey } from "../../i18n/messages";
import { EffectWriting } from "@shikanime-studio/effects";
import { Skill } from "@shikanime-studio/harness";
import { ModuleWriting } from "@shikanime-studio/modules/writing";
import { Option } from "effect";
import blackAndWhite from "../../skills/black-and-white/SKILL.md?raw";
import filmLook from "../../skills/film-look/SKILL.md?raw";
import matchPhotos from "../../skills/match-photos/SKILL.md?raw";
import retouch from "../../skills/retouch-a-portrait/SKILL.md?raw";

/** The skills that Fade comes with. */

interface OwnSkill {
  /** What the settings call it, and say of it. */
  readonly title: MessageKey;
  readonly why: MessageKey;
  readonly skill: Skill.Skill;
}

const read = (text: string) => Option.getOrThrow(Skill.read(text));

export const ownSkills: ReadonlyArray<OwnSkill> = [
  {
    ...{ title: "skills.portrait", why: "skills.portrait.why" },
    skill: read(retouch),
  },
  {
    ...{ title: "skills.match", why: "skills.match.why" },
    skill: read(matchPhotos),
  },
  {
    ...{ title: "skills.film", why: "skills.film.why" },
    skill: read(filmLook),
  },
  {
    ...{ title: "skills.blackAndWhite", why: "skills.blackAndWhite.why" },
    skill: read(blackAndWhite),
  },
  {
    ...{ title: "skills.effect", why: "skills.effect.why" },
    skill: {
      name: "make-an-effect",
      description:
        "How to write an effect for make_effect, when no module of Fade does what is asked.",
      instructions: EffectWriting,
    },
  },
  {
    ...{ title: "skills.module", why: "skills.module.why" },
    skill: {
      name: "make-a-module",
      description:
        "How to write a panel with buttons and sliders, or a tool for yourself, for make_module.",
      instructions: ModuleWriting,
    },
  },
];
