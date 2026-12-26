import { auth } from "@clerk/nextjs/server";
import { getAdminClient } from "@/lib/supabaseAdmin";
import {
  cleanId,
  cleanLine,
  cleanText,
  clientIp,
  isSameOrigin,
  json,
  rateLimit,
  readJson,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const COLLECTIONS = {
  project: {
    items: "projects",
    likes: "project_likes_map",
    comments: "project_comments_map",
  },
  certificate: {
    items: "certificates",
    likes: "cert_likes_map",
    comments: "cert_comments_map",
  },
} as const;

const MAX_COMMENTS_PER_ITEM = 200;
const MAX_COUNT = 1_000_000;

/**
 * Visitor engagement (likes / follows / comments) and owner moderation.
 * Visitors can only ADD one like/follow step or ONE comment per call - they can
 * no longer overwrite whole counters or comment lists like the old client code.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: "Forbidden." }, 403);

  const parsed = await readJson(req, 10_000);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const b = parsed.data ?? {};
  const userId = cleanId(b.userId);
  if (!userId) return json({ error: "Missing user." }, 400);

  const admin = getAdminClient();
  if (!admin) return json({ error: "Server is not configured." }, 500);

  const ip = clientIp(req);
  const action = b.action;
  const delta = b.delta === -1 ? -1 : 1;

  // -------- profile like / follow counters --------------------------------
  if (action === "profile") {
    const col =
      b.kind === "follow"
        ? "follower_count"
        : b.kind === "like"
          ? "like_count"
          : null;
    if (!col) return json({ error: "Invalid request." }, 400);
    const rl = rateLimit(`eng-profile:${ip}:${userId}`, 20, 60 * 60_000);
    if (!rl.ok)
      return json({ error: "Too many actions. Try later." }, 429, {
        "Retry-After": String(rl.retryAfterSec),
      });

    const { data, error } = await admin
      .from("profiles")
      .select(col)
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !data) return json({ error: "Not found." }, 404);
    const current = Number((data as any)[col]) || 0;
    const next = Math.min(MAX_COUNT, Math.max(0, current + delta));
    const { error: upErr } = await admin
      .from("profiles")
      .update({ [col]: next })
      .eq("user_id", userId);
    if (upErr) return json({ error: "Could not update." }, 500);
    return json({ [col]: next });
  }

  // -------- project / certificate actions ---------------------------------
  const cfg = COLLECTIONS[b.collection as keyof typeof COLLECTIONS];
  const itemId = cleanId(b.itemId);
  if (!cfg || !itemId) return json({ error: "Invalid request." }, 400);

  const { data: row, error: readErr } = await admin
    .from("profiles")
    .select(`${cfg.items}, ${cfg.likes}, ${cfg.comments}`)
    .eq("user_id", userId)
    .maybeSingle();
  if (readErr || !row) return json({ error: "Not found." }, 404);

  const r = row as any;
  const exists =
    Array.isArray(r[cfg.items]) &&
    r[cfg.items].some((i: any) => i?.id === itemId);
  if (!exists) return json({ error: "Item not found." }, 404);

  const likes: Record<string, number> = { ...(r[cfg.likes] ?? {}) };
  const comments: Record<string, any[]> = { ...(r[cfg.comments] ?? {}) };

  if (action === "like") {
    const rl = rateLimit(`eng-like:${ip}:${userId}`, 30, 60 * 60_000);
    if (!rl.ok)
      return json({ error: "Too many actions. Try later." }, 429, {
        "Retry-After": String(rl.retryAfterSec),
      });
    likes[itemId] = Math.min(
      MAX_COUNT,
      Math.max(0, (Number(likes[itemId]) || 0) + delta),
    );
  } else if (action === "comment") {
    const rl = rateLimit(`eng-comment:${ip}:${userId}`, 6, 60 * 60_000);
    if (!rl.ok)
      return json({ error: "Too many comments. Try later." }, 429, {
        "Retry-After": String(rl.retryAfterSec),
      });
    const text = cleanText(b.text, 500);
    if (!text) return json({ error: "Comment is empty." }, 400);
    const list = Array.isArray(comments[itemId]) ? comments[itemId] : [];
    if (list.length >= MAX_COMMENTS_PER_ITEM)
      return json({ error: "Comments are full." }, 400);
    comments[itemId] = [
      {
        id: globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 16),
        author: cleanLine(b.author, 40) || "Visitor",
        text,
        timestamp: new Date().toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      },
      ...list,
    ];
  } else if (action === "delete_comment") {
    const { userId: sessionUser } = await auth();
    if (!sessionUser || sessionUser !== userId)
      return json({ error: "Only the owner can delete comments." }, 403);
    const commentId = cleanId(b.commentId);
    comments[itemId] = (
      Array.isArray(comments[itemId]) ? comments[itemId] : []
    ).filter((c) => c?.id !== commentId);
  } else {
    return json({ error: "Invalid request." }, 400);
  }

  const { error: upErr } = await admin
    .from("profiles")
    .update({ [cfg.likes]: likes, [cfg.comments]: comments })
    .eq("user_id", userId);
  if (upErr) return json({ error: "Could not update." }, 500);

  return json({ likes, comments });
}
