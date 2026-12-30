import { Spot } from "@shikanime-studio/guide";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { GuideAddress } from "../../guide/guide";
import { GuideFrame } from "./GuideFrame";
import { GuideLanguage } from "./GuideLanguage";
import { GuideNext } from "./GuideNext";
import { GuideText } from "./GuideText";

/** The guide of an app on a page of its own. */
export function GuidePage({
  path = "",
  html,
}: {
  /** What the address has after `/guide/`. */
  path?: string | undefined;
  /** What `readGuide` gave for the path. */
  html: string | null;
}) {
  const { hash } = useLocation();
  const spot = useMemo<Spot.Spot>(
    () => (hash === "" ? { path } : { path, part: hash }),
    [path, hash],
  );
  const navigate = useNavigate();
  const open = (next: Spot.Spot) =>
    void navigate({ href: Spot.toAddress(GuideAddress, next) });
  return (
    <GuideFrame path={path}>
      <GuideLanguage />
      <GuideText html={html} spot={spot} onOpen={open} />
      <GuideNext path={path} onOpen={open} />
    </GuideFrame>
  );
}
