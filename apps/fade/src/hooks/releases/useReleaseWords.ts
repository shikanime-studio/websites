import type {
  Difference,
  Release,
  ReleaseLink,
} from "../../lib/releases/releases";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { exporterOf } from "../../lib/export/exporters";

const Parts = ["added", "leftOut", "edited"] as const;

/** How a release is called and told apart from others, to the reader. */
export function useReleaseWords() {
  const t = useWords();
  const tag = formattingTag[useLanguage()];
  return {
    title: ({ name, number }: Pick<Release, "name" | "number">): string => {
      const own = t("release.number", { number: String(number) });
      return name === null ? own : `${own}: ${name}`;
    },
    /** How many photos, and in which formats. */
    contents: ({ exports, photos }: Release): string => {
      const formats = new Set(exports.map(({ type }) => exporterOf(type).name));
      return [t("photos.count", { count: photos.length }), ...formats].join(
        ", ",
      );
    },
    /** What is not as it was in the release before. */
    difference: (difference: Difference): string =>
      Parts.filter((part) => difference[part] > 0)
        .map((part) => t(`release.${part}`, { count: difference[part] }))
        .join(", "),
    /** How long a link gives its photos. */
    until: ({ expiresAt }: ReleaseLink): string => {
      const date = new Date(expiresAt);
      return t("release.linkUntil", {
        date: date.toLocaleDateString(tag, { dateStyle: "medium" }),
      });
    },
  };
}
