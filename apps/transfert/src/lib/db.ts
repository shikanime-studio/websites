import type { SQL } from "drizzle-orm";
import type { Schema } from "../schema";
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { transfers } from "../schema";
import { ofTransfer } from "./transfer-id";

export function createD1Database() {
  return drizzle<Schema>(env.DB);
}

/** The files behind a link: one file, or all those of a batch. */
export const inTransfer = (id: string): SQL => ofTransfer(transfers.id, id);
