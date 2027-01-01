import type { FnContext } from "effect/reactivity/Atom";
import type { AddedSkill, WrittenSkill } from "./skills";
import { Effect } from "effect";
import { fn, writable } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { notesAtom } from "./notes";
import {
  addedSkillsAtom,
  NotASkill,
  readSkill,
  skillFrom,
  skillsAtom,
  withSkill,
} from "./skills";

/** What the settings change of the assistant's notes and skills. */

export const forgetNoteAtom = writable(
  () => null,
  (ctx, id: string) =>
    ctx.set(
      notesAtom,
      ctx.get(notesAtom).filter((note) => note.id !== id),
    ),
);

const add = Effect.fnUntraced(function* (
  skill: AddedSkill,
  { registry }: FnContext,
) {
  const before = registry.get(addedSkillsAtom);
  const after = yield* withSkill(before, skill, PAGE_POLICY.ask);
  registry.set(addedSkillsAtom, after);
});

/** Adds each file, up to the first that isn't a skill. */
export const addSkillFilesAtom = fn((files: ReadonlyArray<File>, get) =>
  Effect.forEach(
    files,
    (file) =>
      Effect.flatMap(readSkill(file, PAGE_POLICY.ask), (skill) =>
        add(skill, get),
      ),
    { discard: true },
  ),
);

interface Saved {
  readonly written: WrittenSkill;
  /** The name of the one that it changes. */
  readonly name?: string;
}

export const saveSkillAtom = fn(({ written, ...of }: Saved, get) =>
  Effect.gen(function* () {
    const taken = get.registry.get(skillsAtom).map(({ name }) => name);
    const skill = yield* Effect.mapError(
      Effect.fromOption(skillFrom(written, { ...of, taken })),
      () => new NotASkill({ reason: "tooLong" }),
    );
    yield* add(skill, get);
  }),
);

export const deleteSkillAtom = writable(
  () => null,
  (ctx, name: string) =>
    ctx.set(
      addedSkillsAtom,
      ctx.get(addedSkillsAtom).filter((skill) => skill.name !== name),
    ),
);
