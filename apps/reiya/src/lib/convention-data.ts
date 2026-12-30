import type { LinkedData } from "@shikanime-studio/design/search/linked-data";
import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import { canonicalAddress } from "@shikanime-studio/design/search/page-tags";
import { conventionAddress, daysText } from "./conventions";

/** When and where, then what it is: what a result has room for. */
export const conventionSummary = (
  { days, place, description }: ConventionType,
  language: string,
): string =>
  [
    [days && daysText(days, language), place].filter(Boolean).join(", "),
    description,
  ]
    .filter((part) => part !== "")
    .join(". ");

/**
 * The convention as an event, for search engines. They want a day and a place,
 * so there is nothing to say without both. It holds what the page shows and no
 * more: the ratings of Reiya's cards are not real, and never belong here.
 */
export function conventionData(
  site: string,
  { slug, name, description, days, place, point, website }: ConventionType,
): LinkedData[] {
  if (days === null || place === null) return [];
  const [venue = place] = place.split(", ");
  return [
    {
      "@context": "https://schema.org",
      "@type": "Event",
      name,
      description,
      startDate: days.from,
      endDate: days.to,
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      url: canonicalAddress(site, conventionAddress(slug)),
      ...(website === null ? {} : { sameAs: website }),
      location: {
        "@type": "Place",
        name: venue,
        address: place,
        ...(point === null
          ? {}
          : {
              geo: {
                "@type": "GeoCoordinates",
                latitude: point.lat,
                longitude: point.lng,
              },
            }),
      },
    },
  ];
}
