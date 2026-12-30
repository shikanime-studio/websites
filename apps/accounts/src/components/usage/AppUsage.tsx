import type { AppUsageType } from "@shikanime-studio/accounts-sdk/usage";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";
import { UseRow } from "./UseRow";

const names = { transfert: "Transfert" } as const satisfies Record<
  AppUsageType["app"],
  string
>;

/** What someone uses of one app. */
export function AppUsage({ usage }: { usage: AppUsageType }) {
  const t = useWords();
  const name = names[usage.app];
  return (
    <Card padding={5}>
      <section aria-label={name} className="flex flex-col gap-4">
        <Heading level={2}>{name}</Heading>
        {usage._tag === "Answered" ? (
          <ul className="flex flex-col gap-5">
            {usage.uses.map((use) => (
              <li
                key={use._tag === "Limited" ? use.limit : use._tag}
                className="flex flex-col gap-1"
              >
                <UseRow use={use} />
              </li>
            ))}
          </ul>
        ) : (
          <Text size="sm">{t("usage.away", { app: name })}</Text>
        )}
      </section>
    </Card>
  );
}
