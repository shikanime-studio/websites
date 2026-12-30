import type { UseType } from "@shikanime-studio/sdk/usage";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { FileSize } from "@shikanime-studio/std";
import { useWords } from "../../i18n/messages";

interface RoomProps {
  label: string;
  hint: string;
  used: number;
  /** Null where there is no end to it. */
  most: number | null;
}

/** From here on it is worth a look. */
const nearlyFull = 0.9;

function Room({ label, hint, used, most }: RoomProps) {
  const t = useWords();
  const language = useLanguage();
  const taken = FileSize.format(used, language);
  return (
    <>
      {most === null ? (
        <Text size="sm">{`${label}: ${taken}`}</Text>
      ) : (
        <ProgressBar
          formatValueLabel={() =>
            t("usage.of", {
              used: taken,
              most: FileSize.format(most, language),
            })
          }
          hasValueLabel
          label={label}
          // A limit of nothing is full, and a bar needs a length.
          max={Math.max(most, 1)}
          value={most === 0 ? 1 : Math.min(used, most)}
          variant={used >= most * nearlyFull ? "warning" : "accent"}
        />
      )}
      <Text size="sm" color="secondary">
        {hint}
      </Text>
    </>
  );
}

/** One thing that someone uses, and how much of it they have. */
export function UseRow({ use }: { use: UseType }) {
  const t = useWords();
  if (use._tag === "Limited") {
    const { limit, used, most } = use;
    return (
      <Room
        hint={t(`usage.${limit}Hint`)}
        label={t(`usage.${limit}`)}
        most={most}
        used={used}
      />
    );
  }
  return use.room ? (
    <Room
      hint={t("usage.googleHint")}
      label={t("usage.google")}
      most={use.room.most}
      used={use.room.used}
    />
  ) : (
    <Text size="sm">{t("usage.googleAway")}</Text>
  );
}
