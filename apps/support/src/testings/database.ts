import type { Schema } from "../schema";
import { databaseInMemory } from "@shikanime-studio/config/database-in-memory";

/** The database of Support, empty, in memory. */
export const openDatabase = () => databaseInMemory<Schema>();
