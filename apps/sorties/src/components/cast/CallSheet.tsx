import type { CastMember } from "../../lib/types";
import { StudioFact, StudioFacts } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { SORTIE_ROLES } from "../../lib/cast";

/** Who does what on a shoot, and who else is coming. */
export function CallSheet({
  cast,
  joined,
}: {
  cast: readonly CastMember[];
  joined: readonly string[];
}) {
  const t = useWords();
  const names = new Set(cast.map((member) => member.name));
  // Accepting an invitation puts someone on both lists.
  const others = joined.filter((name) => !names.has(name));
  return (
    <StudioFacts>
      {SORTIE_ROLES.flatMap((role) =>
        cast
          .filter((member) => member.role === role)
          .map((member) => (
            <StudioFact key={member.id} label={t(`role.${role}`)}>
              {member.name}
            </StudioFact>
          )),
      )}
      {others.map((name) => (
        <StudioFact key={name} label={t("people.joined")}>
          {name}
        </StudioFact>
      ))}
    </StudioFacts>
  );
}
