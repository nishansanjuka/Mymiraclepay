import fs from "node:fs";
import { defineConfig } from "drizzle-kit";

// drizzle-kit doesn't read Next's env files, so load DATABASE_URL from them here.
for (const file of [".env.local", ".env"]) {
  if (process.env.DATABASE_URL || !fs.existsSync(file)) continue;
  const m = fs.readFileSync(file, "utf8").match(/^DATABASE_URL=(.*)$/m);
  if (m) process.env.DATABASE_URL = m[1].trim().replace(/^["']|["']$/g, "");
}

export default defineConfig({
  schema: "./src/lib/server/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
