import { auth, currentUser } from "@clerk/nextjs/server";
import { getAdminClient } from "@/lib/supabaseAdmin";
import { hashPassword } from "@/lib/password";
import { isSameOrigin, json, rateLimit, readJson } from "@/lib/security";
import {
  validateCertificates,
  validateHome,
  validateLinks,
  validateProjects,
  validateResume,
} from "@/lib/validators";

export const dynamic = "force-dynamic";

// Request bodies carry base64 images; Vercel caps bodies at ~4.5 MB anyway.
const MAX_BYTES = 4_000_000;

/**
 * Owner-only profile save.
 * The target row is ALWAYS the signed-in user's own (taken from the Clerk
 * session on the server) - the client can never choose whose data to write.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: "Forbidden." }, 403);

  const { userId } = await auth();
  if (!userId) return json({ error: "Please sign in." }, 401);

  const rl = rateLimit(`profile:${userId}`, 60, 10 * 60_000);
  if (!rl.ok)
    return json({ error: "Too many saves. Slow down." }, 429, {
      "Retry-After": String(rl.retryAfterSec),
    });

  const admin = getAdminClient();
  if (!admin) {
    console.error("SUPABASE_SERVICE_ROLE_KEY is not configured.");
    return json({ error: "Server is not configured for saving." }, 500);
  }

  const parsed = await readJson(req, MAX_BYTES);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const { section, data } = parsed.data ?? {};

  const row: Record<string, unknown> = {
    user_id: userId,
    updated_at: new Date().toISOString(),
  };

  switch (section) {
    case "home": {
      Object.assign(row, validateHome(data));
      const user = await currentUser(); // email comes from Clerk, never the client
      row.email = user?.primaryEmailAddress?.emailAddress ?? null;
      break;
    }
    case "projects": {
      const v = validateProjects(data);
      if (!v) return json({ error: "Invalid projects." }, 400);
      row.projects = v;
      break;
    }
    case "certificates": {
      const v = validateCertificates(data);
      if (!v) return json({ error: "Invalid certificates." }, 400);
      row.certificates = v;
      break;
    }
    case "links": {
      const v = validateLinks(data);
      if (!v) return json({ error: "Invalid links." }, 400);
      row.custom_links = v;
      break;
    }
    case "resume": {
      row.resume_data = validateResume(data);
      const newPassword =
        typeof data?.password === "string" ? data.password : "";
      if (newPassword) {
        if (newPassword.length < 6 || newPassword.length > 100) {
          return json({ error: "Password must be 6-100 characters." }, 400);
        }
        row.resume_password_hash = hashPassword(newPassword);
      }
      break;
    }
    default:
      return json({ error: "Unknown section." }, 400);
  }

  const { error } = await admin
    .from("profiles")
    .upsert(row, { onConflict: "user_id" });
  if (error) {
    console.error("profile save failed:", error.message);
    return json({ error: "Could not save. Please try again." }, 500);
  }
  return json({ success: true });
}
