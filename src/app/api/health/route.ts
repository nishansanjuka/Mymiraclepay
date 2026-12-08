import { sql } from "drizzle-orm";
import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Load balancer / container health check: the process is up and the database answers. */
export async function GET() {
  try {
    await db().execute(sql`select 1`);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[health] database check failed", (e as Error).message);
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
