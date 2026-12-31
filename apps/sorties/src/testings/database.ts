import type { Schema } from "../schema";
import { databaseInMemory } from "@shikanime-studio/config/database-in-memory";

/** The database of Sorties, empty, in memory. */
export const openDatabase = () => databaseInMemory<Schema>();
