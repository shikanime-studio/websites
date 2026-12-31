import type { Handed } from "../../lib/handover/handovers";
import { Button } from "@astryxdesign/core/Button";
import { siteOf } from "@shikanime-studio/sdk/site";
import {
  handedOverPath,
  handingApps,
} from "@shikanime-studio/transfert-sdk/handover";
import { useWords } from "../../i18n/messages";

/** The way back to the app that the files came from. */
export function BackToApp({
  handed: { app, back },
  isSent = false,
}: {
  handed: Handed;
  /** Then the app hears of the link, also from who does not go back. */
  isSent?: boolean;
}) {
  const t = useWords();
  const label = t("handover.back", { app: handingApps[app] });
  return (
    <>
      <Button href={back} label={label} variant="secondary" width="100%" />
      {isSent ? (
        <iframe hidden src={`${siteOf(app)}${handedOverPath}`} title={label} />
      ) : null}
    </>
  );
}
