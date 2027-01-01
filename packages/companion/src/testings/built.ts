import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { Option, Schema } from "effect";

/** The program as a file to start, and what it finds on a computer. */

const folder = fileURLToPath(new URL("../..", import.meta.url));

const Artifact = Schema.fromJsonString(
  Schema.Struct({ executable: Schema.String }),
);
const readArtifact = Schema.decodeUnknownOption(Artifact);

let built: string | undefined;

/** The program, built once unless `STUDIO_COMPANION_PROGRAM` names one. */
export function findProgram(): string {
  const { STUDIO_COMPANION_PROGRAM: named } = process.env;
  return (built ??= named ?? buildProgram());
}

function buildProgram(): string {
  const said = execFileSync(
    "cargo",
    [
      ...["build", "--locked", "--message-format", "json"],
      // The one with the icon needs libraries that not every computer has.
      ...["--package", "studio-companion"],
    ],
    {
      ...{ cwd: folder, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  const all = said.split("\n").map((line) => readArtifact(line));
  return Option.getOrThrow(Option.firstSomeOf(all)).executable;
}

/** Leaves on a computer what an earlier sign-in gave, if any. Gives the file. */
export function keepSignIn(
  config: string,
  key: string,
  isNew: boolean,
): string {
  const folder = join(config, "shikanime-studio");
  const file = join(folder, "sign-in.json");
  if (isNew) return file;
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, JSON.stringify({ key, renewal: "a-renewal" }));
  return file;
}
