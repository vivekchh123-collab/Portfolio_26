"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useProfile } from "@/components/ProfileProvider";

// ---- Shown ONLY to visitors who are not logged in. ------------------------
// Logged-in users automatically see THEIR OWN name and role instead.
const OWNER_NAME = "Vivek Chaurasiya";
const OWNER_ROLE = "Full-Stack Developer";
// ---------------------------------------------------------------------------

const DEFAULT_PROFILE_NAME = "Portfolio Owner";
const DEFAULT_PROFILE_ROLE = "Designer & Developer";
const SEEN_KEY = "portfolio-intro-seen";
const COLORS = [
  "#6366f1",
  "#818cf8",
  "#38bdf8",
  "#22d3ee",
  "#34d399",
  "#a78bfa",
];

function greeting(h: number) {
  if (h < 5) return "Burning the midnight oil";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 22) return "Good evening";
  return "Late night";
}

/** Short synthesized rising chime. Only ever called from a click (user gesture). */
function chime() {
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ac = new AC();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t = ac.currentTime + i * 0.07;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.75);
    });
    setTimeout(() => ac.close().catch(() => {}), 1500);
  } catch {
    /* sound is optional */
  }
}

export default function CinematicIntro() {
  const pathname = usePathname();
  const { user, isSignedIn, isLoaded } = useUser();
  const profile = useProfile();
  // The name/role the intro will display. Chosen once, then frozen so the animation is stable.
  const [who, setWho] = useState<{ name: string; role: string } | null>(null);
  const onHome = pathname === "/";
  // Start visible on the home page so there is no flash of the site before the intro.
  const [show, setShow] = useState(onHome);
  const [fading, setFading] = useState(false);
  const [bootStep, setBootStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [meta, setMeta] = useState({ hello: "", place: "", time: "" });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phase = useRef<"intro" | "exit">("intro");
  const exitAt = useRef(0);

  const finish = useCallback(() => {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
    setShow(false);
  }, []);

  const enter = useCallback(
    (withSound: boolean) => {
      if (phase.current === "exit") return;
      phase.current = "exit";
      exitAt.current = performance.now();
      if (withSound) chime();
      setTimeout(() => setFading(true), 350);
      setTimeout(finish, 1150);
    },
    [finish],
  );

  // Work out whose name to show: the logged-in user's own, else the portfolio owner's.
  useEffect(() => {
    if (!show || who || !isLoaded) return;
    const clerkName = (
      user?.fullName ||
      user?.firstName ||
      user?.username ||
      ""
    ).trim();
    const profName =
      profile.name && profile.name !== DEFAULT_PROFILE_NAME
        ? profile.name.trim()
        : "";
    const role =
      profile.role && profile.role !== DEFAULT_PROFILE_ROLE
        ? profile.role.trim()
        : "";
    if (!isSignedIn) {
      setWho({ name: OWNER_NAME, role: OWNER_ROLE });
      return;
    }
    if (profName) {
      setWho({ name: profName, role: role || "Welcome to my portfolio" });
      return;
    }
    // Profile may still be loading from the database: wait briefly, then use the Clerk name.
    const t = setTimeout(
      () =>
        setWho({
          name: clerkName || OWNER_NAME,
          role: role || "Welcome to my portfolio",
        }),
      1200,
    );
    return () => clearTimeout(t);
  }, [show, who, isLoaded, isSignedIn, user, profile.name, profile.role]);

  // Decide whether to play at all.
  useEffect(() => {
    if (!onHome) {
      setShow(false);
      return;
    }
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
      /* ignore */
    }
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (seen || reduce) {
      setShow(false);
      return;
    }
    const d = new Date();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const place = tz.includes("/")
      ? tz.split("/").pop()!.replace(/_/g, " ")
      : tz;
    setMeta({
      hello: greeting(d.getHours()),
      place,
      time: d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
  }, [onHome]);

  // Lock scroll while the intro is on screen; Esc skips, Enter/Space enters.
  useEffect(() => {
    if (!show) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") enter(false);
      else if ((e.key === "Enter" || e.key === " ") && ready) {
        e.preventDefault();
        enter(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [show, ready, enter]);

  // Boot-line typing and the "ready" moment.
  useEffect(() => {
    if (!show || !meta.hello || !who) return;
    const ts = [250, 650, 1050, 1450].map((ms, i) =>
      setTimeout(() => setBootStep(i + 1), ms),
    );
    ts.push(setTimeout(() => setReady(true), 3400));
    return () => ts.forEach(clearTimeout);
  }, [show, meta.hello, who]);

  // The particle show.
  useEffect(() => {
    if (!show || !meta.hello || !who) return;
    const introName = who.name.slice(0, 40);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0,
      h = 0,
      raf = 0,
      alive = true;
    let px: Float32Array, py: Float32Array, vx: Float32Array, vy: Float32Array;
    let tx: Float32Array,
      ty: Float32Array,
      delay: Float32Array,
      col: Uint8Array;
    let n = 0,
      size = 2;
    const pointer = { x: -9999, y: -9999 };
    const t0 = performance.now();

    const build = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const lines =
        w < 640 || introName.length > 22 ? introName.split(" ") : [introName];
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const oc = off.getContext("2d")!;
      let fs = Math.min(h * 0.3, 170);
      const font = (s: number) =>
        `900 ${s}px Inter, system-ui, Arial, sans-serif`;
      oc.font = font(fs);
      while (
        fs > 18 &&
        Math.max(...lines.map((l) => oc.measureText(l).width)) > w * 0.88
      ) {
        fs -= 4;
        oc.font = font(fs);
      }
      oc.fillStyle = "#fff";
      oc.textAlign = "center";
      oc.textBaseline = "middle";
      const lh = fs * 1.08,
        top = h * 0.4 - ((lines.length - 1) * lh) / 2;
      lines.forEach((l, i) => oc.fillText(l, w / 2, top + i * lh));
      const data = oc.getImageData(0, 0, w, h).data;
      const maxP = w < 640 ? 1400 : 2800;
      let step = Math.max(3, Math.round(fs / 24));
      let pts: number[] = [];
      for (;;) {
        pts = [];
        for (let y = 0; y < h; y += step)
          for (let x = 0; x < w; x += step)
            if (data[(y * w + x) * 4 + 3] > 128) pts.push(x, y);
        if (pts.length / 2 <= maxP) break;
        step++;
      }
      n = pts.length / 2;
      size = Math.max(1.6, step * 0.55);
      px = new Float32Array(n);
      py = new Float32Array(n);
      vx = new Float32Array(n);
      vy = new Float32Array(n);
      tx = new Float32Array(n);
      ty = new Float32Array(n);
      delay = new Float32Array(n);
      col = new Uint8Array(n);
      const R = Math.hypot(w, h) * 0.6;
      for (let i = 0; i < n; i++) {
        tx[i] = pts[i * 2];
        ty[i] = pts[i * 2 + 1];
        const a = Math.random() * Math.PI * 2,
          r = R * (0.7 + Math.random() * 0.6);
        px[i] = w / 2 + Math.cos(a) * r;
        py[i] = h / 2 + Math.sin(a) * r;
        delay[i] = Math.random() * 1.1;
        col[i] = Math.min(
          COLORS.length - 1,
          Math.floor((tx[i] / w) * COLORS.length),
        );
      }
    };

    const frame = (now: number) => {
      if (!alive) return;
      const t = (now - t0) / 1000;
      const exiting = phase.current === "exit";
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = exiting ? "rgba(2,6,23,0.12)" : "rgba(2,6,23,0.22)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const cx = w / 2,
        cy = h / 2;
      for (let i = 0; i < n; i++) {
        if (exiting) {
          const dx = px[i] - cx,
            dy = py[i] - cy,
            d = Math.hypot(dx, dy) || 1;
          vx[i] += (dx / d) * 1.4;
          vy[i] += (dy / d) * 1.4;
        } else if (t > delay[i] + 0.35) {
          const k = 0.045;
          vx[i] += (tx[i] - px[i]) * k;
          vy[i] += (ty[i] - py[i]) * k;
          const mdx = px[i] - pointer.x,
            mdy = py[i] - pointer.y,
            md = Math.hypot(mdx, mdy);
          if (md < 90 && md > 0) {
            const f = (90 - md) / 90;
            vx[i] += (mdx / md) * f * 5;
            vy[i] += (mdy / md) * f * 5;
          }
          vx[i] *= 0.84;
          vy[i] *= 0.84;
        } else {
          // swirl around the centre while waiting for this particle's turn
          const dx = px[i] - cx,
            dy = py[i] - cy;
          vx[i] += -dy * 0.0009 - dx * 0.0006;
          vy[i] += dx * 0.0009 - dy * 0.0006;
          vx[i] *= 0.98;
          vy[i] *= 0.98;
        }
        px[i] += vx[i];
        py[i] += vy[i];
      }
      for (let c = 0; c < COLORS.length; c++) {
        ctx.fillStyle = COLORS[c];
        ctx.beginPath();
        for (let i = 0; i < n; i++)
          if (col[i] === c)
            ctx.rect(px[i] - size / 2, py[i] - size / 2, size, size);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };

    const move = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    const leave = () => {
      pointer.x = pointer.y = -9999;
    };
    let rt: ReturnType<typeof setTimeout>;
    const resize = () => {
      clearTimeout(rt);
      rt = setTimeout(build, 150);
    };

    build();
    raf = requestAnimationFrame(frame);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", leave, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(rt);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", leave);
      window.removeEventListener("resize", resize);
    };
  }, [show, meta.hello, who]);

  const boot = [
    "> initialising portfolio...",
    "> loading projects ............ ok",
    "> loading certificates ........ ok",
    `> hello, ${isSignedIn && who ? who.name.split(" ")[0] : "visitor"}${meta.place ? " from " + meta.place : ""} ........ ok`,
  ];

  return (
    <>
      {show && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Welcome"
          className={`fixed inset-0 z-[200] bg-[#020617] text-slate-200 transition-opacity duration-700 print:hidden ${fading ? "opacity-0" : "opacity-100"}`}
        >
          <canvas
            ref={canvasRef}
            className="absolute inset-0"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => enter(false)}
            className="absolute right-4 top-4 rounded-full border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400"
          >
            Skip
          </button>
          <div className="pointer-events-none absolute left-4 top-4 max-w-[70vw] font-mono text-[11px] leading-5 text-emerald-400/80 sm:text-xs">
            {boot.slice(0, bootStep).map((l) => (
              <div key={l} className="truncate">
                {l}
              </div>
            ))}
          </div>
          <div
            className={`absolute inset-x-0 bottom-[14vh] flex flex-col items-center gap-5 px-6 text-center transition-all duration-1000 ${ready ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"}`}
          >
            <p className="text-sm font-semibold tracking-[0.3em] text-indigo-300 uppercase sm:text-base">
              {who?.role ?? ""}
            </p>
            <p className="text-xs text-slate-400 sm:text-sm">
              {meta.hello}. It is {meta.time} where you are. Thanks for stopping
              by.
            </p>
            <button
              type="button"
              tabIndex={ready ? 0 : -1}
              autoFocus
              onClick={() => enter(true)}
              className="rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 px-9 py-3.5 text-sm font-bold text-white shadow-[0_0_40px_rgba(99,102,241,0.55)] transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              Enter portfolio
            </button>
            <p className="hidden text-[11px] text-slate-500 sm:block">
              Press Enter to continue, Esc to skip
            </p>
          </div>
        </div>
      )}
      <Spotlight />
    </>
  );
}

/** Soft light that follows the mouse on desktop. Not rendered on touch screens. */
function Spotlight() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches)
      return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el) return;
    el.style.display = "block";
    let raf = 0,
      x = 0,
      y = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          el.style.transform = `translate(${x - 300}px, ${y - 300}px)`;
        });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-30 hidden h-[600px] w-[600px] rounded-full print:hidden"
      style={{
        background:
          "radial-gradient(circle, rgba(99,102,241,0.13), transparent 62%)",
        willChange: "transform",
      }}
    />
  );
}
