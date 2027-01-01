import { posix } from "node:path";

/** What an agent reads: an `AGENTS.md` or a skill, by its path from the root. */
export interface Instructions {
  readonly path: string;
  readonly text: string;
}

/** The repository, as far as instructions speak of it. */
export interface Repository {
  readonly has: (path: string) => boolean;
  /** The scripts of a workspace, by its folder. Nothing for any other folder. */
  readonly scriptsOf: (folder: string) => ReadonlySet<string> | undefined;
}

const fence = /^\s*```.*?^\s*```/gms;
const span = /`([^`\n]+)`/g;
const link = /\]\(([^)\s#]+)[^)\s]*\)/g;
const command = /\bpnpm -C (\S+) ([\w:-]+)/g;

/** What stands for something else, such as `<app>` or `*`, names no file. */
const written = /^[\w.$@{}[\]/-]+$/;
const fromRoot = /^(?:apps|packages|\.agents)\//;
const inWorkspace =
  /^(?:docs|guide|jxl|listed|public|scripts|seeds|src|tests)\//;
const ofWorkspace = /^((?:apps|packages)\/[^/]+)\/AGENTS\.md$/;

const found = (text: string, pattern: RegExp): string[] =>
  Array.from(text.matchAll(pattern), ([, first = ""]) => first);

/** The path from the root, when this is one that can be looked up. */
const pathOf = (page: string, name: string): string[] => {
  if (!written.test(name)) return [];
  if (fromRoot.test(name)) return [name];
  const [, workspace] = ofWorkspace.exec(page) ?? [];
  return workspace !== undefined && inWorkspace.test(name)
    ? [posix.join(workspace, name)]
    : [];
};

/** Every file and folder that instructions name, by its path from the root. */
export function pathsIn({ path, text }: Instructions): string[] {
  const prose = text.replaceAll(fence, "");
  const named = found(prose, span).flatMap((name) => pathOf(path, name));
  const linked = found(prose, link)
    .filter((target) => !target.includes(":"))
    .map((target) => posix.join(posix.dirname(path), target));
  return [...new Set([...named, ...linked])];
}

/** What pnpm runs by itself, without a script. */
const ofPnpm = new Set(["exec", "install", "add"]);

const commandFaults = (text: string, { scriptsOf }: Repository): string[] =>
  Array.from(text.matchAll(command), ([, folder = "", script = ""]) => ({
    folder,
    script,
  }))
    .filter(({ folder }) => written.test(folder))
    .filter(
      ({ folder, script }) =>
        !ofPnpm.has(script) && !scriptsOf(folder)?.has(script),
    )
    .map(({ folder, script }) => `${folder} has no script "${script}"`);

const heading = /^---\n(.*?)\n---$/ms;
const about = /^description:\s+(.+)/ms;
const colon = /:\s/;

/**
 * An agent chooses a skill by its description. In YAML a colon and a space
 * begin another value, and then the whole description is lost.
 */
const descriptionFaults = ({ path, text }: Instructions): string[] => {
  if (!path.endsWith("/SKILL.md")) return [];
  const [, head = ""] = heading.exec(text) ?? [];
  const [, description] = about.exec(head) ?? [];
  if (description === undefined) return ["it has no description"];
  return colon.test(description)
    ? ["a colon in its description hides it from agents"]
    : [];
};

/** What instructions say that is not so, or no longer. */
export const faultsOfInstructions = (
  page: Instructions,
  repository: Repository,
  { mostLines }: { readonly mostLines: number },
): string[] => {
  const lines = page.text.trimEnd().split("\n").length;
  return [
    ...pathsIn(page)
      .filter((path) => !repository.has(path))
      .map((path) => `${path} is not there`),
    ...commandFaults(page.text, repository),
    ...descriptionFaults(page),
    ...(lines > mostLines
      ? [`${String(lines)} lines are too many to keep in mind`]
      : []),
  ];
};
