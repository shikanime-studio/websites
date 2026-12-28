import type { RoleName } from "../../lib/roles";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Card } from "@astryxdesign/core/Card";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Struct } from "effect";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { ClosedPage } from "../../components/pages/ClosedPage";
import { useRole } from "../../hooks/useRole";
import { useWords } from "../../i18n/messages";
import { peopleAtom } from "../../lib/atoms";
import { authClient } from "../../lib/auth-client";
import { may, roleOf, roles } from "../../lib/roles";

export const Route = createFileRoute("/settings/people")({
  // Read with the cookies of the browser.
  ssr: "data-only",
  component: PeoplePage,
});

function PeoplePage() {
  return may(useRole(), "user", "list") ? <People /> : <ClosedPage />;
}

function People() {
  const t = useWords();
  const toast = useToast();
  const me = useStudioUser();
  const [search, setSearch] = useState("");
  const found = peopleAtom(search.trim());
  const result = useAtomValue(found);
  const refresh = useAtomRefresh(found);
  const [changing, setChanging] = useState<string | null>(null);

  async function giveRole(userId: string, role: RoleName) {
    setChanging(userId);
    const own = t("people.failed");
    const refusal = await authClient.admin.setRole({ userId, role }).then(
      ({ error }) => (error ? refusalOf(error, own) : null),
      () => own,
    );
    setChanging(null);
    if (refusal !== null) toast({ body: refusal, type: "error" });
    refresh();
  }

  return (
    <PageShell>
      <StudioPageHeader lede={t("people.lead")} title={t("people.title")} />
      <div className="flex max-w-3xl flex-col gap-4">
        <TextInput
          label={t("people.search")}
          value={search}
          onChange={setSearch}
          hasClear
        />
        {isFailure(result) ? (
          <Text role="alert">{t("people.unread")}</Text>
        ) : null}
        {isSuccess(result) ? (
          <>
            <Text size="sm" color="secondary">
              {result.value.total === 0
                ? t("people.none")
                : t("people.shown", {
                    shown: String(result.value.users.length),
                    total: String(result.value.total),
                  })}
            </Text>
            {result.value.users.length > 0 ? (
              <Card padding={0}>
                <ul className="divide-border divide-y">
                  {result.value.users.map((person) => (
                    <li
                      key={person.id}
                      className="flex items-center gap-3 px-4 py-3"
                    >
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
                        isLoading={changing === person.id}
                        isDisabled={person.id === me?.id}
                        disabledMessage={t("people.own")}
                        onChange={(role) =>
                          void giveRole(person.id, roleOf(role))
                        }
                      />
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </>
        ) : null}
        {!isFailure(result) && !isSuccess(result) ? (
          <StudioContentLoading />
        ) : null}
      </div>
    </PageShell>
  );
}
