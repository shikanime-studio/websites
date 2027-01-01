import type { Permission } from "@shikanime-studio/foundation/access/permission";
import { Card } from "@astryxdesign/core/Card";
import { PageShell } from "@shikanime-studio/design";
import { Allowed } from "@shikanime-studio/foundation/access/allowed";

/** Leads to Accounts, where someone lets Sorties use another app for them. */
export function AllowWindow({ permission }: { permission: Permission }) {
  return (
    <PageShell>
      <div className="mx-auto w-full max-w-lg">
        <Card padding={6}>
          <div className="flex flex-col items-center gap-4 text-center">
            <Allowed app="Sorties" home="/" permission={permission} />
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
