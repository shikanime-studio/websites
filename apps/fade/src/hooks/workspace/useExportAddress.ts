import { useEffect, useEffectEvent } from "react";
import { useIsPhone } from "../useIsPhone";
import { useWorkspace } from "./useWorkspace";

/** An address of the export opens its tab, where it is no workspace. */
export function useExportAddress() {
  const isPhone = useIsPhone();
  const { workspace, open, openPlace } = useWorkspace();
  const isAsked = !isPhone && workspace === "export";
  const show = useEffectEvent(() => {
    open("export");
    openPlace("edit");
  });
  useEffect(() => {
    if (isAsked) show();
  }, [isAsked]);
}
