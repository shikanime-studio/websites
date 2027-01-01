import { migrated } from "@shikanime-studio/config/migrations";
import { openMemory } from "@shikanime-studio/platform/memory";

/** The database of Links, empty, in memory. */
export const openDatabase = () => openMemory(migrated().sqlite);
