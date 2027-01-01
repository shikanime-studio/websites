import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import { StudioPicture } from "@shikanime-studio/design";
import { StudioLongList } from "@shikanime-studio/design/list";
import { RouterLink } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";

/** The artists and circles who have a booth there. */
export function Booths({ booths }: Pick<ConventionType, "booths">) {
  const t = useWords();
  return (
    <section aria-labelledby="booths" className="flex max-w-2xl flex-col gap-4">
      <h2 className="studio-heading text-xl" id="booths">
        {t("convention.booths")}
      </h2>
      {booths.length > 0 ? (
        <StudioLongList
          aria-labelledby="booths"
          className="border-border border-t"
          items={booths}
          keyOf={({ id }) => id}
        >
          {(booth, place) => (
            <li
              {...place}
              className="border-border flex items-center gap-3 border-b py-3"
            >
              <StudioPicture
                alt=""
                className="h-8 w-8 shrink-0 rounded-full"
                height={32}
                src={booth.avatar.src}
                width={32}
              />
              <RouterLink
                className="min-w-0 flex-1 truncate font-semibold hover:underline"
                href={`/artists/${booth.id}`}
              >
                {booth.name}
              </RouterLink>
              <span className="text-secondary font-mono text-xs">
                {t("convention.items", { count: booth.itemCount })}
              </span>
            </li>
          )}
        </StudioLongList>
      ) : (
        <p className="text-secondary text-sm">{t("convention.noBooths")}</p>
      )}
    </section>
  );
}
