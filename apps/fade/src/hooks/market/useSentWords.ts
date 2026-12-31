import type { SentModule } from "@shikanime-studio/fade-sdk/shared-module";
import { useWords } from "../../i18n/messages";

/** How a module that someone sent fared, in a sentence or two. */
export function useSentWords(): (sent: SentModule) => string {
  const t = useWords();
  return ({ number, state, note, shown, stopped }) => {
    if (stopped !== null) return t("market.stoppedFor", { reason: stopped });
    const still =
      shown !== null && shown !== number
        ? ` ${t("market.stillShown", { number: shown })}`
        : "";
    switch (state) {
      case "waiting":
        return t("market.waiting", { number }) + still;
      case "returned":
        return (
          t("market.returned", { number, note: note ?? "" }) +
          (shown === null ? ` ${t("market.notShown")}` : still)
        );
      case "accepted":
        return t(shown === null ? "market.left" : "market.accepted", {
          number,
        });
      case "replaced":
        return t("market.left");
    }
  };
}
