import type { Schema } from "../schema";
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";

export const createD1Database = () => drizzle<Schema>(env.DB);
