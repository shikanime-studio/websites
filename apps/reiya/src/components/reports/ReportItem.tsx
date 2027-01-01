import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { SignedIn } from "@shikanime-studio/foundation/auth/client";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { longest } from "@shikanime-studio/reiya-sdk/own-merch";
import { Flag } from "lucide-react";
import { useState } from "react";
import { useMerchRefusal } from "../../hooks/useMerchRefusal";
import { useWords } from "../../i18n/messages";
import { reportItemAtom } from "../../rpc/client";
import { FormWindow } from "../own-merch/FormWindow";

/** Tells the studio what is wrong with a piece, for who is signed in. */
export function ReportItem({ id }: { id: string }) {
  const t = useWords();
  const [shown, show] = useWindowInAddress("report");
  const close = () => show(null);
  return (
    <>
      <Button
        icon={<Flag aria-hidden className="h-4 w-4" />}
        label={t("report.open")}
        onClick={() => show("item")}
        variant="ghost"
      />
      <FormWindow
        isOpen={shown === "item"}
        onClose={close}
        title={t("report.title")}
      >
        <SignedIn why={t("report.signIn")}>
          {() => <ReportForm id={id} onDone={close} />}
        </SignedIn>
      </FormWindow>
    </>
  );
}

function ReportForm({ id, onDone }: { id: string; onDone: () => void }) {
  const t = useWords();
  const toast = useToast();
  const refusal = useMerchRefusal();
  const [reason, setReason] = useState("");
  const { change, isChanging } = useChange();
  const report = useAtomSet(reportItemAtom, { mode: "promiseExit" });
  const send = async () => {
    const payload = { id, reason: reason.trim() };
    if (!(await change(() => report({ payload }), refusal))) return;
    toast({ body: t("report.sent") });
    onDone();
  };
  return (
    <div className="flex flex-col gap-4">
      <TextArea
        description={t("report.who")}
        hasAutoFocus
        label={t("report.reason")}
        maxLength={longest.reason}
        onChange={setReason}
        rows={4}
        value={reason}
        width="100%"
      />
      <Button
        isDisabled={reason.trim() === ""}
        isLoading={isChanging}
        label={t("report.send")}
        onClick={() => void send()}
        variant="primary"
        width="100%"
        {...useOnlineOnly()}
      />
    </div>
  );
}
