/// <reference types="vitest/config" />
import { moduleTests } from "@shikanime-studio/config/vitest";
import { getViteConfig } from "astro/config";

export default getViteConfig({ test: moduleTests }, { configFile: false });
