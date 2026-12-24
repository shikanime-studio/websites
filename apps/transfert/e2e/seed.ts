import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SampleId, samples } from "./sample.ts";

/** Puts the samples in the local database and bucket, as if just sent. */

const wrangler = (...args: string[]) =>
  execFileSync("pnpm", ["exec", "wrangler", ...args, "--local"], {
    stdio: ["ignore", "ignore", "inherit"],
  });

const folder = mkdtempSync(join(tmpdir(), "transfert-"));
const expiresAt = Math.floor(Date.now() / 1000) + 24 * 60 * 60;

const rows = samples.map(({ name, buffer }, position) => {
  const id = `${SampleId}/${String(position)}`;
  const path = join(folder, String(position));
  writeFileSync(path, buffer);
  wrangler("r2", "object", "put", `transfert/${id}`, "--file", path);
  return `('${id}', '${name}', ${String(buffer.length)}, ${String(position)}, '${id}', 'sample', 0, ${String(expiresAt)})`;
});

const sql = join(folder, "seed.sql");
writeFileSync(
  sql,
  `insert or replace into user (id, name, email, email_verified, created_at, updated_at)
  values ('sample', 'Sample', 'sample@example.com', 1, 0, 0);
delete from transfer where user_id = 'sample';
insert into transfer (id, filename, size, position, object_key, user_id, created_at, expires_at)
  values ${rows.join(", ")};`,
);
wrangler("d1", "execute", "transfert", "--yes", "--file", sql);
