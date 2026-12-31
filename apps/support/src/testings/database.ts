import type { Schema } from "../schema";
import { migrated } from "@shikanime-studio/config/migrations";
import { openMemory } from "@shikanime-studio/platform/memory";

/** The database of Support, empty, in memory. */
export const openDatabase = () => openMemory<Schema>(migrated().sqlite);
