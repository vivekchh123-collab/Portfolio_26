"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X, Activity, Mail, ExternalLink } from "lucide-react";
import { SITE } from "@/lib/siteConfig";

type Health = {
  status: "operational" | "degraded";
  checks: { website: string; database: string };
  checkedAt: string;
};
type Modal = "status" | "contact" | null;

const linkCls =
  "text-slate-600 transition-colors hover:text-indigo-600 hover:underline dark:text-slate-400 dark:hover:text-indigo-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 rounded-sm";

function Col({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <nav aria-label={title}>
      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      <ul className="mt-4 space-y-3 text-sm">{children}</ul>
    </nav>
  );
}

export default function Footer() {
  const [modal, setModal] = useState<Modal>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [failed, setFailed] = useState(false);
  const footerRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const fetched = useRef(false);

  const loadHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) throw new Error("bad");
      setHealth((await res.json()) as Health);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  // Check status once, only when the footer scrolls into view (no cost for people who never get there).
  useEffect(() => {
    const el = footerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !fetched.current) {
        fetched.current = true;
        void loadHealth();
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [loadHealth]);

  const open = (m: Modal, e: React.MouseEvent<HTMLElement>) => {
    opener.current = e.currentTarget;
    setModal(m);
    if (m === "status") void loadHealth();
  };
  const close = useCallback(() => {
    setModal(null);
    opener.current?.focus();
  }, []);

  useEffect(() => {
    if (!modal) return;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [modal, close]);

  const ok = health?.status === "operational";
  const pill = failed
    ? { t: "Status unavailable", c: "bg-slate-400" }
    : !health
      ? { t: "Checking status", c: "bg-slate-400 animate-pulse" }
      : ok
        ? { t: "All systems operational", c: "bg-emerald-500" }
        : { t: "Degraded performance", c: "bg-amber-500" };

  const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

  return (
    <>
      {/* extra bottom padding keeps the floating Command Center button off the last line */}
      <footer
        ref={footerRef}
        className="w-full border-t border-slate-200 bg-slate-50 px-6 pb-24 pt-12 transition-colors dark:border-slate-800 dark:bg-slate-950 print:hidden"
      >
        <div className="mx-auto max-w-7xl">
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-6">
            <div className="col-span-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 text-slate-900 dark:text-white"
                aria-label={`${SITE.brand} home`}
              >
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 100 100"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M 10 20 L 50 90 L 90 20 L 72 20 L 50 62 L 38 40 L 52 40 L 40 20 Z" />
                </svg>
                <span className="text-lg font-black tracking-tight">
                  {SITE.brand}
                </span>
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {SITE.tagline}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <a
                  href={SITE.githubUrl}
                  {...ext}
                  className="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:text-indigo-400"
                >
                  GitHub
                </a>
                <a
                  href={SITE.leetcodeUrl}
                  {...ext}
                  className="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:text-indigo-400"
                >
                  LeetCode
                </a>
              </div>
            </div>

            <Col title="Explore">
              <li>
                <Link href="/" className={linkCls}>
                  About me
                </Link>
              </li>
              <li>
                <Link href="/projects" className={linkCls}>
                  Projects
                </Link>
              </li>
              <li>
                <Link href="/certificates" className={linkCls}>
                  Certificates
                </Link>
              </li>
              <li>
                <Link href="/resume" className={linkCls}>
                  Resume
                </Link>
              </li>
            </Col>

            <Col title="Resources">
              <li>
                <a
                  href={SITE.repoUrl}
                  {...ext}
                  className={`${linkCls} inline-flex items-center gap-1`}
                >
                  Documentation <ExternalLink size={12} />
                </a>
              </li>
              <li>
                <a
                  href={SITE.githubUrl}
                  {...ext}
                  className={`${linkCls} inline-flex items-center gap-1`}
                >
                  Source code <ExternalLink size={12} />
                </a>
              </li>
            </Col>

            <Col title="Legal">
              <li>
                <Link href="/terms" className={linkCls}>
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className={linkCls}>
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/security" className={linkCls}>
                  Security
                </Link>
              </li>
            </Col>

            <Col title="Support">
              <li>
                <button
                  type="button"
                  onClick={(e) => open("status", e)}
                  className={`${linkCls} cursor-pointer`}
                >
                  System status
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={(e) => open("contact", e)}
                  className={`${linkCls} cursor-pointer`}
                >
                  Contact
                </button>
              </li>
            </Col>
          </div>

          <div className="mt-12 flex flex-col gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p>
              &copy;{" "}
              <span suppressHydrationWarning>{new Date().getFullYear()}</span>{" "}
              {SITE.brand}. All rights reserved.
            </p>
            <button
              type="button"
              onClick={(e) => open("status", e)}
              aria-label={`${pill.t}. Open system status`}
              className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full border border-slate-300 px-3 py-1.5 font-medium text-slate-700 transition hover:border-indigo-500 dark:border-slate-700 dark:text-slate-300"
            >
              <span className={`h-2 w-2 rounded-full ${pill.c}`} /> {pill.t}
            </button>
          </div>
        </div>
      </footer>

      {modal && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-modal-title"
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              aria-label="Close"
              className="absolute right-4 top-4 cursor-pointer text-slate-400 hover:text-black dark:hover:text-white"
            >
              <X size={18} />
            </button>

            {modal === "status" && (
              <>
                <h2
                  id="footer-modal-title"
                  className="flex items-center gap-2 text-base font-bold"
                >
                  <Activity size={20} /> System status
                </h2>
                <div
                  className={`flex items-center gap-2 text-sm font-semibold ${failed ? "text-slate-500" : !health ? "text-slate-500" : ok ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${pill.c}`} />{" "}
                  {pill.t}
                </div>
                {health && (
                  <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-800">
                    {(
                      [
                        ["Website", health.checks.website],
                        ["Database", health.checks.database],
                      ] as const
                    ).map(([n, v]) => (
                      <li
                        key={n}
                        className="flex items-center justify-between px-4 py-2.5"
                      >
                        <span>{n}</span>
                        <span
                          className={
                            v === "ok"
                              ? "font-semibold text-emerald-600 dark:text-emerald-400"
                              : "font-semibold text-amber-600"
                          }
                        >
                          {v === "ok" ? "Operational" : "Issue detected"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {failed && (
                  <p className="text-sm text-slate-500">
                    We could not reach the status check just now. Please try
                    again shortly.
                  </p>
                )}
                {health && (
                  <p className="text-xs text-slate-500">
                    Live check at{" "}
                    {new Date(health.checkedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    . This reflects the website and its database right now, not
                    a historical uptime figure.
                  </p>
                )}
              </>
            )}

            {modal === "contact" && (
              <>
                <h2
                  id="footer-modal-title"
                  className="flex items-center gap-2 text-base font-bold"
                >
                  <Mail size={20} /> Contact
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  For project collaboration, opportunities, privacy requests or
                  security reports, reach out here:
                </p>
                <ul className="space-y-2 text-sm">
                  {SITE.contactEmail && (
                    <li>
                      <a
                        className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        href={`mailto:${SITE.contactEmail}`}
                      >
                        {SITE.contactEmail}
                      </a>
                    </li>
                  )}
                  <li>
                    <a
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      href={SITE.githubUrl}
                      {...ext}
                    >
                      GitHub
                    </a>
                  </li>
                  <li>
                    <a
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      href={SITE.leetcodeUrl}
                      {...ext}
                    >
                      LeetCode
                    </a>
                  </li>
                  <li>
                    <Link
                      className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      href="/resume"
                      onClick={close}
                    >
                      Request resume access
                    </Link>
                  </li>
                </ul>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
