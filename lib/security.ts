/**
 * Shared server-side security helpers (rate limiting, origin checks,
 * input sanitising). Server-only: never import this from a client component.
 */

// ---------------------------------------------------------------------------
// Rate limiting (fixed window, in-memory).
// NOTE: on serverless hosts (Vercel) each warm instance keeps its own memory,
// so this is a best-effort brake against floods and spam, not a hard global
// limit. For a hard limit, swap `rateLimit` for Upstash Redis / Vercel KV.
// ---------------------------------------------------------------------------
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();

  if (buckets.size > 5000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }

  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }
  b.count += 1;
  if (b.count > limit) {
    return { ok: false, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  }
  return { ok: true, retryAfterSec: 0 };
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim().slice(0, 64);
  return (req.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

// ---------------------------------------------------------------------------
// Same-origin check for state-changing requests (CSRF / cross-site abuse).
// ---------------------------------------------------------------------------
export function isSameOrigin(req: Request): boolean {
  const host = req.headers.get("host");
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      return !!host && new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  // Some browsers omit Origin on same-origin requests; Sec-Fetch-Site covers it.
  return req.headers.get("sec-fetch-site") === "same-origin";
}

// ---------------------------------------------------------------------------
// Body reading with a hard size cap.
// ---------------------------------------------------------------------------
export async function readJson(
  req: Request,
  maxBytes: number,
): Promise<
  { ok: true; data: any } | { ok: false; status: number; error: string }
> {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > maxBytes)
    return { ok: false, status: 413, error: "Request too large." };
  let text: string;
  try {
    text = await req.text();
  } catch {
    return { ok: false, status: 400, error: "Invalid request." };
  }
  if (text.length > maxBytes)
    return { ok: false, status: 413, error: "Request too large." };
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON." };
  }
}

// ---------------------------------------------------------------------------
// Sanitisers. React already escapes text on render; these enforce *shape*
// (length, allowed URL schemes) so bad data never reaches the database.
// ---------------------------------------------------------------------------
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function cleanText(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return v.replace(CONTROL_CHARS, "").trim().slice(0, max);
}

/** Single-line text: also strips CR/LF (prevents email-header injection). */
export function cleanLine(v: unknown, max: number): string {
  return cleanText(v, max).replace(/[\r\n]+/g, " ");
}

/** Only http(s) URLs. Rejects javascript:, data:, vbscript:, file: etc. */
export function cleanUrl(v: unknown, max = 500): string {
  if (typeof v !== "string") return "";
  const raw = v.replace(CONTROL_CHARS, "").trim().slice(0, max);
  if (!raw) return "";
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    return u.protocol === "https:" || u.protocol === "http:"
      ? u.toString()
      : "";
  } catch {
    return "";
  }
}

const IMAGE_DATA_URI =
  /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;

/** Allows https image URLs or small raster data URIs. Never SVG/HTML. */
export function cleanImage(v: unknown, maxDataUriChars = 1_500_000): string {
  if (typeof v !== "string") return "";
  const s = v.trim();
  if (!s) return "";
  if (s.startsWith("data:")) {
    return s.length <= maxDataUriChars && IMAGE_DATA_URI.test(s) ? s : "";
  }
  return cleanUrl(s, 1000).startsWith("https://") ? cleanUrl(s, 1000) : "";
}

export function cleanStringList(
  v: unknown,
  maxItems: number,
  maxLen: number,
): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => cleanText(x, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function cleanId(v: unknown): string {
  return typeof v === "string"
    ? v.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64)
    : "";
}

export function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}
