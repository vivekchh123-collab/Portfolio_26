import { supabase } from "@/lib/supabaseClient";
import { clientIp, json, rateLimit } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * Public health check used by the footer status badge.
 * Returns only coarse "ok / error" values: no versions, hostnames or error text.
 */
export async function GET(req: Request) {
  const rl = rateLimit(`health:${clientIp(req)}`, 30, 60_000);
  if (!rl.ok)
    return json({ error: "Too many requests." }, 429, {
      "Retry-After": String(rl.retryAfterSec),
    });

  let database: "ok" | "error" = "error";
  try {
    const timeout = new Promise<never>((_, rej) =>
      setTimeout(() => rej(new Error("timeout")), 4000),
    );
    const query = supabase
      .from("profiles")
      .select("user_id", { head: true, count: "exact" })
      .limit(1);
    const { error } = await Promise.race([query, timeout]);
    database = error ? "error" : "ok";
  } catch {
    database = "error";
  }
  const status = database === "ok" ? "operational" : "degraded";
  return json({
    status,
    checks: { website: "ok", database },
    checkedAt: new Date().toISOString(),
  });
}
