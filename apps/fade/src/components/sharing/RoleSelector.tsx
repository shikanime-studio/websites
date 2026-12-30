import type { GivenRole } from "@shikanime-studio/app/access/project-roles";
import { Selector } from "@astryxdesign/core/Selector";
import { GivenRoleSchema } from "@shikanime-studio/app/access/project-roles";
import { Schema } from "effect";
import { useWords } from "../../i18n/messages";

const isGivenRole = Schema.is(GivenRoleSchema);

/** What someone may do in a project, among what can be given. */
export function RoleSelector({
  label,
  role,
  isDisabled = false,
  isLabelHidden = false,
  onChange,
}: {
  label: string;
  role: GivenRole;
  isDisabled?: boolean;
  isLabelHidden?: boolean;
  onChange: (role: GivenRole) => void;
}) {
  const t = useWords();
  return (
    <Selector
      label={label}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      options={GivenRoleSchema.literals.map((value) => ({
        value,
        label: t(`sharing.${value}`),
      }))}
      value={role}
      onChange={(value) => {
        if (isGivenRole(value) && value !== role) onChange(value);
      }}
    />
  );
}
