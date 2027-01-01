import type { Capability, Gate } from "@shikanime-studio/modules";
import type { MessageKey, useWords } from "../../i18n/messages";

/** What is asked and listed of a capability, in words of Fade. */

type Say = ReturnType<typeof useWords>;
type Permitted = Capability.Capability;

const addressOf = (capability: Permitted) =>
  capability._tag === "network" ? { address: capability.address } : {};

/** What a module may do with it. */
export const mayIn = (t: Say, capability: Permitted): string => {
  const key: MessageKey = `live.may.${capability._tag}`;
  return t(key, addressOf(capability));
};

/** What the person decides. */
export const questionIn = (
  t: Say,
  { capability }: Gate.Question,
  name: string,
): string =>
  t(`live.question.${capability._tag}`, { name, ...addressOf(capability) });

/** What follows from a yes: two things together are said as one. */
export const whyIn = (
  t: Say,
  { capability, leaks }: Gate.Question,
): ReadonlyArray<string> => [
  ...leaks.flatMap(({ what, where }) =>
    what._tag === "look" || what._tag === "know"
      ? [t(`live.leak.${what._tag}`, addressOf(where))]
      : [],
  ),
  ...(capability._tag === "edit" ? [t("live.undo")] : []),
];
