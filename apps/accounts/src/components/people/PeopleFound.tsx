import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { match } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { peopleAtom } from "../../lib/atoms";
import { PersonRow } from "./PersonRow";

/** The people a search finds, and how many of them are shown. */
export function PeopleFound({ search }: { search: string }) {
  const t = useWords();
  const found = peopleAtom(search);
  const refresh = useAtomRefresh(found);
  return match(useAtomValue(found), {
    onInitial: () => <StudioContentLoading />,
    onFailure: ({ cause }) => <FailureText cause={cause} own={nothingOwn} />,
    onSuccess: ({ value: { total, users } }) => (
      <>
        <Text size="sm" color="secondary">
          {total === 0
            ? t("people.none")
            : t("people.shown", {
                shown: String(users.length),
                total: String(total),
              })}
        </Text>
        {users.length > 0 ? (
          <Card padding={0}>
            <ul className="divide-border divide-y">
              {users.map((person) => (
                <PersonRow
                  key={person.id}
                  person={person}
                  onChanged={refresh}
                />
              ))}
            </ul>
          </Card>
        ) : null}
      </>
    ),
  });
}
