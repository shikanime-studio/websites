import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useWords } from "../../i18n/messages";

export interface Secret {
  name: string;
  id: string;
  secret: string;
}

/** A secret just made. Only its hash is kept, so it can't be shown again. */
export function AppSecret({
  secret: { name, id, secret },
  onDone,
}: {
  secret: Secret;
  onDone: () => void;
}) {
  const t = useWords();
  return (
    <Card padding={5}>
      <div role="status" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Text weight="semibold">{t("apps.secretTitle", { name })}</Text>
          <Text size="sm" color="secondary">
            {t("apps.secretHint")}
          </Text>
        </div>
        <TextInput label={t("apps.id")} value={id} isReadOnly />
        <TextInput label={t("apps.secret")} value={secret} isReadOnly />
        <Button label={t("apps.done")} variant="primary" onClick={onDone} />
      </div>
    </Card>
  );
}
