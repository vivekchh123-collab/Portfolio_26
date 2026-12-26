import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { getAdminClient } from "@/lib/supabaseAdmin";
import { supabase } from "@/lib/supabaseClient";
import {
  cleanId,
  cleanLine,
  cleanText,
  clientIp,
  isSameOrigin,
  rateLimit,
  readJson,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const DUMMY_EMAILS = [
  "hello@reallygreatsite.com",
  "trackerrproo@gmail.com",
  "contact@example.com",
];
const EMAIL_RE = /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]+$/;

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Sends the portfolio OWNER an access-request email.
 * SECURITY: the recipient is looked up server-side from the profile ID.
 * The old `ownerEmail` field from the browser is intentionally ignored, so this
 * endpoint can no longer be abused to send mail to arbitrary people.
 */
export async function POST(req: Request) {
  if (!isSameOrigin(req))
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const ip = clientIp(req);
  const parsed = await readJson(req, 10_000);
  if (!parsed.ok)
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status },
    );

  const targetUserId = cleanId(parsed.data?.targetUserId);
  const visitorName = cleanLine(parsed.data?.visitorName, 80);
  const contactNumber = cleanLine(parsed.data?.contactNumber, 80);
  const reason = cleanText(parsed.data?.reason, 600);

  if (!targetUserId || !visitorName || !reason || !contactNumber) {
    return NextResponse.json(
      { error: "Please fill out all fields." },
      { status: 400 },
    );
  }

  // 3 requests/hour per visitor IP, 10/hour per profile: stops mail-bombing.
  const a = rateLimit(`mail-ip:${ip}`, 3, 60 * 60_000);
  const b = rateLimit(`mail-target:${targetUserId}`, 10, 60 * 60_000);
  if (!a.ok || !b.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 },
    );
  }

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.error("Missing Gmail credentials in environment variables.");
    return NextResponse.json(
      { error: "Could not send the request right now." },
      { status: 500 },
    );
  }

  // Server-side recipient lookup (service role if configured, else public read).
  let recipientEmail: string | null = null;
  try {
    const client = getAdminClient() ?? supabase;
    const { data: profile } = await client
      .from("profiles")
      .select("email, resume_data")
      .eq("user_id", targetUserId)
      .maybeSingle();
    const found = (profile?.resume_data?.email || profile?.email || "").trim();
    if (
      found &&
      EMAIL_RE.test(found) &&
      !DUMMY_EMAILS.includes(found.toLowerCase())
    ) {
      recipientEmail = found;
    }
  } catch (err) {
    console.warn("Recipient lookup error:", err);
  }

  if (!recipientEmail) {
    return NextResponse.json(
      { error: "Could not find the profile owner's email address." },
      { status: 404 },
    );
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });

    const safeName = escapeHtml(visitorName);
    const safeContact = escapeHtml(contactNumber);
    const safeReason = escapeHtml(reason).replace(/\n/g, "<br/>");

    await transporter.sendMail({
      from: `"Portfolio Access Request" <${process.env.GMAIL_USER}>`,
      to: recipientEmail,
      subject: `New Resume Access Request from ${visitorName}`.slice(0, 150),
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0f172a; color: #f8fafc; padding: 24px; border-radius: 16px;">
          <h2 style="color: #6366f1; margin-top: 0;">Resume Access Request</h2>
          <p style="color: #94a3b8; font-size: 14px;">A visitor requested access to your protected resume details on your portfolio.</p>
          <div style="background-color: #1e293b; padding: 16px; border-radius: 12px; border: 1px solid #334155; margin: 20px 0;">
            <p style="margin: 6px 0; font-size: 14px;"><strong style="color: #cbd5e1;">Visitor Name:</strong> ${safeName}</p>
            <p style="margin: 6px 0; font-size: 14px;"><strong style="color: #cbd5e1;">Contact Info:</strong> ${safeContact}</p>
            <p style="margin: 6px 0; font-size: 14px;"><strong style="color: #cbd5e1;">Reason for Request:</strong> ${safeReason}</p>
          </div>
          <p style="color: #64748b; font-size: 12px;">This message was typed by a website visitor. Do not click unknown links.</p>
        </div>`,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Nodemailer dispatch error:", error);
    return NextResponse.json(
      { error: "Failed to send the request. Please try again later." },
      { status: 500 },
    );
  }
}
