import type { AnyD1Database } from "drizzle-orm/d1";
import type { Db } from "./database";
import { drizzle } from "drizzle-orm/d1";

/** A database of Cloudflare D1, by its binding. */
export const openD1 = (binding: AnyD1Database): Db => drizzle(binding);
