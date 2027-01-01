import type { RoleName } from "../../lib/roles";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineField } from "@shikanime-studio/foundation/use-online-only";
import { Effect, Struct } from "effect";
import { useWords } from "../../i18n/messages";
import { authClient } from "../../lib/auth-client";
import { roleOf, roles } from "../../lib/roles";

interface PersonRowProps {
  person: {
    id: string;
    name: string;
    email: string;
    role?: string | null;
  };
  onChanged: () => void;
}

/** Someone with an account, and the role they have, which can be changed. */
export function PersonRow({ person, onChanged }: PersonRowProps) {
  const t = useWords();
  const onlineField = useOnlineField();
  const me = useStudioUser();
  const { change, isChanging } = useChange();

  async function giveRole(role: RoleName) {
    await change(
      () =>
        Effect.runPromiseExit(
          askAuth(() => authClient.admin.setRole({ userId: person.id, role })),
        ),
      nothingOwn,
    );
    onChanged();
  }

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Avatar name={person.name} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Text size="sm" weight="semibold" maxLines={1}>
          {person.name}
        </Text>
        <Text size="sm" color="secondary" maxLines={1}>
          {person.email}
        </Text>
      </span>
      <Selector
        label={t("people.role", { name: person.name })}
        isLabelHidden
        size="sm"
        options={Struct.keys(roles).map((value) => ({
          value,
          label: t(`role.${value}`),
        }))}
        value={roleOf(person.role)}
        isLoading={isChanging}
        isDisabled={person.id === me?.id}
        disabledMessage={t("people.own")}
        {...onlineField}
        onChange={(role) => void giveRole(roleOf(role))}
      />
    </li>
  );
}
