import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh } from "@effect/atom-react";
import { StudioContentLoading } from "@shikanime-studio/design";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { useWords } from "../../i18n/messages";
import { peopleAtom } from "../../lib/atoms";
import { PersonRow } from "./PersonRow";

/** The people a search finds, and how many of them are shown. */
export function PeopleFound({ search }: { search: string }) {
  const t = useWords();
  const found = peopleAtom(search);
  const refresh = useAtomRefresh(found);
  return (
    <Loaded
      atom={found}
      failed={(unread) => <NotLoaded {...unread} own={nothingOwn} />}
      waiting={<StudioContentLoading />}
    >
      {({ total, users }) => (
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
      )}
    </Loaded>
  );
}
