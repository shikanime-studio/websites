import type { AppName } from "@shikanime-studio/design/ports";
import { developmentPorts } from "@shikanime-studio/design/ports";

const isApp = (name: string): name is AppName =>
  Object.hasOwn(developmentPorts, name);

/** Every app that starts here. Support is online still, but has no code. */
export const startedApps: readonly AppName[] = Object.keys(developmentPorts)
  .filter(isApp)
  .filter((app) => app !== "support");
