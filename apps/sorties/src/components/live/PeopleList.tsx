import type { Point } from "@shikanime-studio/foundation/places/place";
import type { LivePerson } from "@shikanime-studio/sorties-sdk/live";
import { useLocale } from "@astryxdesign/core/i18n";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { Duration } from "effect";
import { useWords } from "../../i18n/messages";
import { LIVE_POLICY, PAGE_POLICY } from "../../lib/config";
import { formatDistance, formatRelative } from "../../lib/format";
import { isThere, metersBetween } from "../../lib/live/nearness";

/** Each person who shares, how far they are from the place, and a way there. */
export function PeopleList({
  now,
  people,
  place,
}: {
  now: number;
  people: readonly LivePerson[];
  place: Point | null;
}) {
  const t = useWords();
  if (people.length === 0) {
    return <p className="text-secondary text-sm">{t("live.none")}</p>;
  }
  return (
    <ul aria-live="polite" className="flex flex-col gap-2">
      {people.map((person) => (
        <PersonRow key={person.seat} now={now} person={person} place={place} />
      ))}
    </ul>
  );
}

function PersonRow({
  now,
  person: { name, whose, position, seenAt },
  place,
}: {
  now: number;
  person: LivePerson;
  place: Point | null;
}) {
  const t = useWords();
  const lang = useLocale();
  const isOld = now - seenAt >= Duration.toMillis(LIVE_POLICY.recentFor);
  const facts = [
    place &&
      (isThere(position, place, PAGE_POLICY)
        ? t("live.there")
        : t("live.away", {
            distance: formatDistance(metersBetween(position, place), lang),
          })),
    isOld && formatRelative(seenAt, lang, now),
  ].filter(Boolean);
  return (
    <li className="flex items-center justify-between gap-3 text-sm">
      <span className="min-w-0 truncate">
        {whose === "mine" ? t("live.me", { name }) : name}
        {facts.length > 0 ? (
          <span className="text-secondary">{` · ${facts.join(" · ")}`}</span>
        ) : null}
      </span>
      <StudioLeavingLink
        className="text-accent underline"
        href={`https://www.google.com/maps?q=${position.lat},${position.lng}`}
        target="_blank"
      >
        {t("live.map")}
      </StudioLeavingLink>
    </li>
  );
}
