/** Small browser helpers that call this site's own secured API routes. */
export async function saveProfileSection(
  section: "home" | "projects" | "certificates" | "links" | "resume",
  data: unknown,
): Promise<{ error: { message: string } | null }> {
  try {
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section, data }),
    });
    if (res.ok) return { error: null };
    const body = await res.json().catch(() => ({}));
    return { error: { message: body?.error || `Save failed (${res.status})` } };
  } catch {
    return { error: { message: "Network error. Please try again." } };
  }
}

export async function engage(
  payload: Record<string, unknown>,
): Promise<any | null> {
  try {
    const res = await fetch("/api/engagement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
