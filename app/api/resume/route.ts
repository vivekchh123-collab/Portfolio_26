import { auth } from "@clerk/nextjs/server";
import { getAdminClient } from "@/lib/supabaseAdmin";
import { safeEqual, hashPassword, verifyPassword } from "@/lib/password";
import {
  clientIp,
  cleanId,
  isSameOrigin,
  json,
  rateLimit,
  readJson,
} from "@/lib/security";
import { publicResumeView } from "@/lib/validators";

export const dynamic = "force-dynamic";

async function loadRow(userId: string) {
  const admin = getAdminClient();
  if (!admin) return { error: "not-configured" as const };
  const { data, error } = await admin
    .from("profiles")
    .select("resume_data, resume_password_hash")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return { error: "db" as const };
  return { row: data };
}

/** Never return the password (or its hash) to any browser. */
function withoutSecrets(resume: any) {
  const { password: _legacy, ...rest } = resume ?? {};
  return rest;
}

/**
 * GET /api/resume?userId=...
 *  - owner (signed in as that user): full resume
 *  - everyone else: only name / role / open-to-work + whether it is locked
 */
export async function GET(req: Request) {
  const userId = cleanId(new URL(req.url).searchParams.get("userId"));
  if (!userId) return json({ error: "Missing user." }, 400);

  const rl = rateLimit(`resume-get:${clientIp(req)}`, 120, 60_000);
  if (!rl.ok)
    return json({ error: "Too many requests." }, 429, {
      "Retry-After": String(rl.retryAfterSec),
    });

  const { userId: sessionUser } = await auth();
  const res = await loadRow(userId);
  if ("error" in res) return json({ error: "Unavailable." }, 500);

  const resume = res.row?.resume_data ?? {};
  if (sessionUser && sessionUser === userId) {
    return json({
      locked: false,
      resume: withoutSecrets(resume),
      hasPassword: !!(res.row?.resume_password_hash || resume.password),
    });
  }
  return json({ locked: true, resume: publicResumeView(resume) });
}

/** POST /api/resume  { userId, password }  -> unlocks the full resume. */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: "Forbidden." }, 403);

  const parsed = await readJson(req, 2_000);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const userId = cleanId(parsed.data?.userId);
  const password =
    typeof parsed.data?.password === "string"
      ? parsed.data.password.slice(0, 200)
      : "";
  if (!userId || !password) return json({ error: "Missing fields." }, 400);

  // Brute-force protection: per IP+profile, and per profile overall.
  const a = rateLimit(`unlock:${clientIp(req)}:${userId}`, 5, 15 * 60_000);
  const b = rateLimit(`unlock-all:${userId}`, 30, 15 * 60_000);
  if (!a.ok || !b.ok) {
    return json({ error: "Too many attempts. Try again later." }, 429, {
      "Retry-After": String(Math.max(a.retryAfterSec, b.retryAfterSec)),
    });
  }

  const res = await loadRow(userId);
  if ("error" in res) return json({ error: "Unavailable." }, 500);
  const resume = res.row?.resume_data;
  if (!resume) return json({ error: "Incorrect password." }, 401);

  let ok = false;
  const hash = res.row?.resume_password_hash as string | null | undefined;
  if (hash) {
    ok = verifyPassword(password, hash);
  } else if (typeof resume.password === "string" && resume.password) {
    // One-time migration of an old plaintext password -> scrypt hash.
    ok = safeEqual(password, resume.password);
    if (ok) {
      const admin = getAdminClient();
      await admin
        ?.from("profiles")
        .update({
          resume_password_hash: hashPassword(password),
          resume_data: withoutSecrets(resume),
        })
        .eq("user_id", userId);
    }
  }
  // No password set at all => stays locked (the old "1234" default is gone).

  if (!ok) return json({ error: "Incorrect password! Try again." }, 401);
  return json({ locked: false, resume: withoutSecrets(resume) });
}
