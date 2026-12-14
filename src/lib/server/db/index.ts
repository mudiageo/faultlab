import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { DATABASE_URL } from "$app/env/private";

export const db = DATABASE_URL
  ? drizzle(postgres(DATABASE_URL), { schema })
  : (null as unknown as ReturnType<typeof drizzle<typeof schema>>);
