import type { Option } from "effect";
import type { PagePolicy } from "../policy";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Skill } from "@shikanime-studio/harness";
import { Effect, Schema } from "effect";
import { keepAlive, kvs, make, runtime } from "effect/reactivity/Atom";
import { ownSkills } from "./own-skills";

/** The skills that people add, kept in this browser. */

const Added = Schema.Struct({
  ...Skill.Skill.fields,
  /** What the person calls it, in any script. */
  title: Schema.String,
  /** Not there for one that the person wrote or opened. */
  madeBy: Schema.optionalKey(Schema.Literal("assistant")),
});
export type AddedSkill = typeof Added.Type;

export const addedSkillsAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-assistant-skills",
    schema: Schema.Array(Added),
    defaultValue: (): ReadonlyArray<AddedSkill> => [],
  }),
);

/** All that the assistant has. One of a person takes the place of ours. */
export const skillsAtom = make((get): ReadonlyArray<Skill.Skill> => {
  const added = get(addedSkillsAtom);
  const names = new Set(added.map(({ name }) => name));
  const own = ownSkills.map(({ skill }) => skill);
  return [...own.filter(({ name }) => !names.has(name)), ...added];
});

/** Why a file or a text can't be a skill. */
export class NotASkill extends Schema.TaggedError<NotASkill>()("NotASkill", {
  reason: Schema.Literals(["unreadable", "tooLong", "tooMany"]),
}) {}

type Limits = Pick<PagePolicy["ask"], "longestSkill" | "mostSkills">;

/** With one more, which takes the place of one with the same name. */
export const withSkill = (
  skills: ReadonlyArray<AddedSkill>,
  skill: AddedSkill,
  { longestSkill, mostSkills }: Limits,
): Effect.Effect<ReadonlyArray<AddedSkill>, NotASkill> => {
  const others = skills.filter(({ name }) => name !== skill.name);
  if (skill.instructions.length > longestSkill) {
    return Effect.fail(new NotASkill({ reason: "tooLong" }));
  }
  return others.length >= mostSkills
    ? Effect.fail(new NotASkill({ reason: "tooMany" }))
    : Effect.succeed([...others, skill]);
};

/** A file SKILL.md, or one with another name that is written like it. */
export const readSkill = Effect.fnUntraced(
  function* (
    file: Blob,
    { largestSkillFile }: Pick<PagePolicy["ask"], "largestSkillFile">,
  ) {
    if (file.size > largestSkillFile) {
      return yield* new NotASkill({ reason: "tooLong" });
    }
    const text = yield* Effect.tryPromise(() => file.text());
    const skill = yield* Effect.fromOption(Skill.read(text));
    return { ...skill, title: skill.name };
  },
  Effect.mapError((cause) =>
    cause instanceof NotASkill
      ? cause
      : new NotASkill({ reason: "unreadable" }),
  ),
);

/** What a person writes in the settings. */
export interface WrittenSkill {
  readonly title: string;
  readonly description: string;
  readonly instructions: string;
}

/** Kept free at the end of a name, for the number that tells two apart. */
const RoomForNumber = "-999".length;
/** Everything that isn't a small Latin letter or a digit. */
const Others = /[^a-z0-9]+/g;
const AtEnds = /^-|-$/g;
const Accents = /\p{M}/gu;

/** The title as the model knows it, or a number for one in another script. */
export function nameFor(title: string, taken: ReadonlyArray<string>): string {
  const plain = title.normalize("NFD").replaceAll(Accents, "").toLowerCase();
  const name = plain
    .replaceAll(Others, "-")
    .slice(0, Skill.longestName - RoomForNumber)
    .replaceAll(AtEnds, "");
  const first = name === "" ? "skill" : name;
  let free = first;
  for (let at = 2; taken.includes(free); at++) free = `${first}-${at}`;
  return free;
}

const readWritten = Schema.decodeUnknownOption(Added);

/** What was written, as a skill. `name` is that of the one it changes. */
export const skillFrom = (
  { title, description, instructions }: WrittenSkill,
  { name, taken }: { name?: string; taken: ReadonlyArray<string> },
): Option.Option<AddedSkill> =>
  readWritten({
    name: name ?? nameFor(title, taken),
    title: title.trim(),
    description: description.trim(),
    instructions: instructions.trim(),
  });
