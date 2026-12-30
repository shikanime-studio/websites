import { useAtom } from "@effect/atom-react";
import { StudioUnsupportedNotice } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { warningsAtom } from "../../lib/compatibility/compatibility-atoms";

/** Says at the start what won't work here, until the user waves it away. */
export function CompatibilityNotice() {
  const t = useWords();
  const [warnings, dismiss] = useAtom(warningsAtom);
  if (warnings.length === 0) return null;
  return (
    <div className="mb-8">
      <StudioUnsupportedNotice
        help={warnings
          .map((feature) => t(`compat.${feature}.broken`))
          .join(" ")}
        link={{ href: "/settings#compatibility", label: t("compat.see") }}
        onDismiss={() => dismiss()}
        what={t("compat.notice")}
      />
    </div>
  );
}
