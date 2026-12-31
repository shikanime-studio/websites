import { Text } from "@astryxdesign/core/Text";
import { createFileRoute } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";

export const Route = createFileRoute("/inbox/")({
  ssr: "data-only",
  component: NoneOpen,
});

/** The room beside the list, while no ticket is open. */
function NoneOpen() {
  const t = useWords();
  return (
    <div className="hidden lg:block">
      <Text color="secondary" size="sm">
        {t("inbox.choose")}
      </Text>
    </div>
  );
}
