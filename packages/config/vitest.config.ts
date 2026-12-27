import { defineConfig } from "vitest/config";
import { moduleTests } from "./src/vitest.ts";

export default defineConfig({ test: moduleTests });
