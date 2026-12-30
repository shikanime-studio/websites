import { Avatar } from "@astryxdesign/core/Avatar";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { StudioMark } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { ChevronRight } from "lucide-react";
import { useWords } from "../../i18n/messages";

const styles = stylex.create({
  clip: { overflow: "hidden" },
  grow: { flex: "1" },
});

const PREVIEW_ROWS = ["details", "security", "apps"] as const;

const APP_NAME = "Accounts";
const SAMPLE = { name: "Shikanime Deva", email: "william@shikanime.studio" };

/** A drawing of an account, for who has none yet. */
export function AccountPreview() {
  return (
    <Card padding={0} width="100%" xstyle={styles.clip}>
      <div className="grid sm:grid-cols-[150px_minmax(0,1fr)]">
        <Sections />
        <Details />
      </div>
    </Card>
  );
}

function Sections() {
  const t = useWords();
  return (
    <div className="border-border hidden flex-col gap-1 border-r p-4 sm:flex">
      <div className="mb-3 flex items-center gap-2">
        <StudioMark app={APP_NAME} size={24} />
        <Text size="sm" weight="semibold">
          {APP_NAME}
        </Text>
      </div>
      <span className="nav-current px-2.5 py-2 text-xs font-semibold">
        {t("profiles")}
      </span>
      <span className="text-secondary px-2.5 py-2 text-xs">
        {t("security")}
      </span>
      <span className="text-secondary px-2.5 py-2 text-xs">{t("apps")}</span>
    </div>
  );
}

function Details() {
  const t = useWords();
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 px-4 py-4">
        <Avatar name={SAMPLE.name} size="md" />
        <div className="flex min-w-0 flex-col">
          <Text size="sm" weight="semibold">
            {SAMPLE.name}
          </Text>
          <Text size="sm" color="secondary" maxLines={1}>
            {SAMPLE.email}
          </Text>
        </div>
      </div>
      <Divider />
      <ul className="flex flex-col">
        {PREVIEW_ROWS.map((row) => (
          <li
            key={row}
            className="border-border flex items-center gap-3 border-b px-4 py-2.5 last:border-b-0"
          >
            <Text size="sm" xstyle={styles.grow}>
              {t(row)}
            </Text>
            <ChevronRight size={15} aria-hidden className="text-secondary/50" />
          </li>
        ))}
      </ul>
    </div>
  );
}
