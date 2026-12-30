import { useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { Navigate } from "@tanstack/react-router";
import { isFailure } from "effect/reactivity/AsyncResult";
import { sortieAtom } from "../../lib/atoms";
import { statusWith } from "../../lib/changes";
import { useChanges } from "../../lib/outbox";
import { Shoot } from "./Shoot";
import { ShootFailed } from "./ShootFailed";

/** Reads the shoot, with what was changed on this device on top. */
export function LoadedShoot({ id }: { id: string }) {
  const refresh = useAtomRefresh(sortieAtom(id));
  const result = useAtomSuspense(sortieAtom(id), { includeFailure: true });
  const changes = useChanges();
  if (isFailure(result)) {
    return <ShootFailed cause={result.cause} onRetry={refresh} />;
  }
  const sortie = result.value;
  // An outing has a single page, the one that everyone sees.
  return sortie.kind === "outing" ? (
    <Navigate
      params={{ token: sortie.shareToken }}
      replace
      search={{}}
      to="/s/$token"
    />
  ) : (
    <Shoot sortie={{ ...sortie, status: statusWith(sortie, changes) }} />
  );
}
