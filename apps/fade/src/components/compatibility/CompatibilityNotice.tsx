import { Banner } from "@astryxdesign/core/Banner";
import { Link } from "@astryxdesign/core/Link";
import { useAtom } from "@effect/atom-react";
import * as stylex from "@stylexjs/stylex";
import { useWords } from "../../i18n/messages";
import { warningsAtom } from "../../lib/compatibility/compatibility-atoms";

/** On a line of its own, high enough for a finger. */
const styles = stylex.create({
  see: {
    alignItems: "center",
    display: "flex",
    minHeight: "2.5rem",
    width: "fit-content",
  },
});

/** Says at the start what won't work here, until the user waves it away. */
export function CompatibilityNotice() {
  const t = useWords();
  const [warnings, dismiss] = useAtom(warningsAtom);
  if (warnings.length === 0) return null;
  return (
    <div className="mb-8">
      <Banner
        status="warning"
        title={t("compat.notice")}
        description={
          <>
            {warnings.map((feature) => t(`compat.${feature}.broken`)).join(" ")}
            <Link
              color="inherit"
              size="sm"
              hasUnderline
              href="/settings#compatibility"
              xstyle={styles.see}
            >
              {t("compat.see")}
            </Link>
          </>
        }
        isDismissable
        onDismiss={() => dismiss()}
      />
    </div>
  );
}
