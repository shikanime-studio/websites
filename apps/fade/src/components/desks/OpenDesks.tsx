import type { NamedDesk } from "../../hooks/desks/useDesks";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { StudioIconButton, StudioWaiting } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useDesks } from "../../hooks/desks/useDesks";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { DeskPhoto } from "./DeskPhoto";

/**
 * What is open on a phone, which has no window for it: in a row over the
 * projects, the last one first.
 */
export function OpenDesks() {
  const t = useWords();
  const isPhone = useIsPhone();
  const { lastUsed, isWaiting } = useDesks();
  if (!isPhone || (!isWaiting && lastUsed.length === 0)) return null;
  return (
    <section aria-label={t("desk.open")} className="mb-8 flex flex-col gap-3">
      <h2 className="m-0 text-base font-medium">{t("desk.open")}</h2>
      {isWaiting ? (
        <StudioWaiting>
          <Skeleton height={136} width={144} />
        </StudioWaiting>
      ) : (
        <ul
          aria-label={t("desk.open")}
          className="m-0 flex list-none gap-3 overflow-x-auto p-0"
        >
          {lastUsed.map((named) => (
            <OpenDesk key={named.desk.id} {...named} />
          ))}
        </ul>
      )}
    </section>
  );
}

function OpenDesk({ desk, name }: NamedDesk) {
  const t = useWords();
  const { go, close } = useDesks();
  return (
    <li className="w-36 shrink-0">
      <button
        type="button"
        aria-label={t("desk.go", { name })}
        className="border-border bg-card block aspect-3/2 w-full cursor-pointer overflow-hidden border p-0"
        onClick={() => go(desk)}
      >
        <DeskPhoto desk={desk} />
      </button>
      <div className="flex items-center justify-between gap-1">
        <span className="min-w-0 truncate" title={name}>
          <Text type="label">{name}</Text>
        </span>
        <StudioIconButton
          icon={<X className="h-4 w-4" />}
          label={t("desk.close", { name })}
          size="sm"
          variant="ghost"
          onClick={() => close(desk)}
        />
      </div>
    </li>
  );
}
