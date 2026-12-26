import type { CastMember } from "../lib/types";
import { useTranslator } from "@astryxdesign/core/i18n";
import { SORTIE_ROLES } from "../lib/cast";

/** Who does what on a shoot, and who else is coming. */
export function CallSheet({
  cast,
  joined,
}: {
  cast: readonly CastMember[];
  joined: readonly string[];
}) {
  const t = useTranslator();
  const names = new Set(cast.map((member) => member.name));
  // Accepting an invitation puts someone on both lists.
  const others = joined.filter((name) => !names.has(name));
  return (
    <dl className="studio-readout">
      {SORTIE_ROLES.flatMap((role) =>
        cast
          .filter((member) => member.role === role)
          .map((member) => (
            <Row key={member.id} name={member.name} what={t(`role.${role}`)} />
          )),
      )}
      {others.map((name) => (
        <Row key={name} name={name} what={t("people.joined")} />
      ))}
    </dl>
  );
}

function Row({ name, what }: { name: string; what: string }) {
  return (
    <div>
      <dt>{what}</dt>
      <dd>{name}</dd>
    </div>
  );
}
