"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Command, Mic, Search, Sparkles, Terminal, X, CornerDownLeft } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useProfile } from "@/components/ProfileProvider";
import { analyzeMatch, type MatchResult } from "@/lib/skillMatch";

type Mode = "search" | "terminal" | "match";
interface Cmd { id: string; label: string; hint: string; run: () => void }
interface Line { kind: "in" | "out" | "err"; text: string }

// Minimal typing for the browser speech API (not in lib.dom for all targets).
interface SpeechRec {
  lang: string; interimResults: boolean; maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
  start: () => void; stop: () => void;
}

const PAGES: { name: string; path: string; words: string[] }[] = [
  { name: "Home / About me", path: "/", words: ["home", "about", "me", "profile", "cgpa"] },
  { name: "Projects", path: "/projects", words: ["project", "projects", "work", "apps"] },
  { name: "Certificates", path: "/certificates", words: ["certificate", "certificates", "certs", "courses"] },
  { name: "Resume", path: "/resume", words: ["resume", "cv"] },
];

export default function CommandCenter() {
  const router = useRouter();
  const { user } = useUser();
  const { name, role, bio } = useProfile();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("search");
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState(0);
  const [lines, setLines] = useState<Line[]>([
    { kind: "out", text: "Welcome. Type 'help' to see commands." },
  ]);
  const [jd, setJd] = useState("");
  const [result, setResult] = useState<MatchResult | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const [profileText, setProfileText] = useState("");
  const [projectNames, setProjectNames] = useState<string[]>([]);
  const [certNames, setCertNames] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SpeechRec | null>(null);

  // Load the signed-in user's public profile text for matching (safe columns only).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let text = `${role} ${bio}`;
      if (user?.id) {
        const { data } = await supabase
          .from("profiles")
          .select("projects, certificates")
          .eq("user_id", user.id)
          .single();
        const projects = Array.isArray(data?.projects) ? data!.projects : [];
        const certs = Array.isArray(data?.certificates) ? data!.certificates : [];
        if (!cancelled) {
          setProjectNames(projects.map((p: { name?: string }) => String(p?.name ?? "")).filter(Boolean));
          setCertNames(certs.map((c: { title?: string }) => String(c?.title ?? "")).filter(Boolean));
        }
        text += " " + projects
          .map((p: { name?: string; description?: string; techStack?: string[] }) =>
            `${p?.name ?? ""} ${p?.description ?? ""} ${(p?.techStack ?? []).join(" ")}`)
          .join(" ");
        text += " " + certs
          .map((c: { title?: string; issuer?: string }) => `${c?.title ?? ""} ${c?.issuer ?? ""}`)
          .join(" ");
      }
      if (!cancelled) setProfileText(text);
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id, role, bio]);

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    setVoiceOk(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  const close = useCallback(() => { setOpen(false); recRef.current?.stop(); }, []);
  const go = useCallback((path: string) => { router.push(path); close(); }, [router, close]);

  // Global shortcuts: Ctrl/Cmd+K toggles, Esc closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault(); setOpen((o) => !o);
      } else if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => { document.body.style.overflow = prev; clearTimeout(t); };
  }, [open, mode]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [lines]);

  const commands: Cmd[] = useMemo(() => [
    ...PAGES.map((p) => ({ id: p.path, label: `Go to ${p.name}`, hint: p.path, run: () => go(p.path) })),
    { id: "match", label: "Job Match Analyzer", hint: "paste a job description", run: () => { setMode("match"); } },
    { id: "term", label: "Open terminal", hint: "type commands", run: () => { setMode("terminal"); } },
    { id: "top", label: "Scroll to top", hint: "", run: () => { window.scrollTo({ top: 0, behavior: "smooth" }); close(); } },
    { id: "print", label: "Print / save resume as PDF", hint: "opens resume", run: () => go("/resume") },
  ], [go, close]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => (c.label + " " + c.hint).toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => { setSel(0); }, [query, mode]);

  const say = (text: string, kind: Line["kind"] = "out") =>
    setLines((l) => [...l.slice(-200), { kind, text }]);

  const runTerminal = (raw: string) => {
    const cmd = raw.trim();
    if (!cmd) return;
    setLines((l) => [...l.slice(-200), { kind: "in", text: cmd }]);
    const [c, ...rest] = cmd.toLowerCase().split(/\s+/);
    const arg = rest.join(" ");
    switch (c) {
      case "help":
        say("whoami | projects | certs | skills | open <page> | match | clear | exit");
        break;
      case "whoami": say(`${name} - ${role}`); if (bio) say(bio); break;
      case "projects": say(projectNames.length ? projectNames.map((p, i) => `${i + 1}. ${p}`).join("\n") : "Sign in as the owner to list projects, or type: open projects"); break;
      case "certs": case "certificates": say(certNames.length ? certNames.map((p, i) => `${i + 1}. ${p}`).join("\n") : "No certificates loaded. Try: open certificates"); break;
      case "skills": say(analyzeMatch(profileText, profileText).jdSkills.join(", ") || "No skills detected yet."); break;
      case "open": case "cd": {
        const page = PAGES.find((p) => p.words.includes(arg) || p.path === "/" + arg);
        if (page) { say(`Opening ${page.name}...`); setTimeout(() => go(page.path), 250); }
        else say(`Unknown page '${arg}'. Try: home, projects, certificates, resume`, "err");
        break;
      }
      case "match": setMode("match"); break;
      case "clear": setLines([]); break;
      case "exit": close(); break;
      case "sudo": say("Nice try. Permission denied.", "err"); break;
      default: say(`command not found: ${c}. Type 'help'.`, "err");
    }
  };

  // Voice: "show projects", "open resume", "go home" ...
  const toggleVoice = () => {
    if (listening) { recRef.current?.stop(); return; }
    const w = window as unknown as Record<string, new () => SpeechRec>;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "en-IN"; rec.interimResults = false; rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const said = (e.results[0]?.[0]?.transcript ?? "").toLowerCase();
      setQuery(said);
      const page = PAGES.find((p) => p.words.some((wd) => said.includes(wd)));
      if (page) go(page.path);
      else if (said.includes("top")) { window.scrollTo({ top: 0, behavior: "smooth" }); close(); }
      else if (said.includes("match") || said.includes("job")) setMode("match");
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec; setListening(true);
    try { rec.start(); } catch { setListening(false); }
  };

  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(filtered.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === "Enter") filtered[sel]?.run();
  };

  const tabBtn = (m: Mode, label: string, Icon: typeof Search) => (
    <button
      key={m} type="button" onClick={() => setMode(m)}
      className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:gap-1.5 sm:px-3 ${
        mode === m ? "bg-indigo-600 text-white" : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"}`}
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </button>
  );

  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)} aria-label="Open command center"
        className="fixed bottom-5 left-4 z-40 flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3.5 py-2.5 text-xs font-bold text-slate-700 shadow-lg backdrop-blur hover:scale-105 transition dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200 print:hidden"
      >
        <Command className="h-4 w-4 text-indigo-500" />
        <span className="hidden sm:inline">Command Center</span>
        <kbd className="hidden rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 md:inline dark:bg-slate-800">Ctrl K</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-slate-950/60 p-3 pt-[8vh] backdrop-blur-sm print:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div role="dialog" aria-modal="true" aria-label="Command center" className="flex max-h-[84vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 p-2 dark:border-slate-800">
              <div className="flex min-w-0 gap-0.5 sm:gap-1">
                {tabBtn("search", "Search", Search)}
                {tabBtn("terminal", "Terminal", Terminal)}
                {tabBtn("match", "Match", Sparkles)}
              </div>
              <div className="flex items-center gap-1">
                {voiceOk && (
                  <button type="button" onClick={toggleVoice} aria-label="Voice command" aria-pressed={listening}
                    className={`rounded-lg p-2 ${listening ? "animate-pulse bg-rose-500 text-white" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"}`}>
                    <Mic className="h-4 w-4" />
                  </button>
                )}
                <button type="button" onClick={close} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
              </div>
            </div>

            {mode === "search" && (
              <>
                <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onSearchKey}
                  placeholder={listening ? "Listening..." : "Type a command or say 'show projects'"}
                  className="w-full border-b border-slate-200 bg-transparent px-4 py-3 text-base outline-none dark:border-slate-800" />
                <ul className="overflow-y-auto p-2">
                  {filtered.length === 0 && <li className="p-4 text-sm text-slate-500">No match.</li>}
                  {filtered.map((c, i) => (
                    <li key={c.id}>
                      <button type="button" onClick={c.run} onMouseEnter={() => setSel(i)}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${i === sel ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300" : ""}`}>
                        <span className="min-w-0 truncate font-medium">{c.label}</span>
                        <span className="flex shrink-0 items-center gap-1 text-xs text-slate-400">{c.hint}{i === sel && <CornerDownLeft className="h-3 w-3" />}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {mode === "terminal" && (
              <>
                <div className="h-72 overflow-y-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-300 sm:text-sm">
                  {lines.map((l, i) => (
                    <div key={i} className={`whitespace-pre-wrap break-words ${l.kind === "err" ? "text-rose-400" : l.kind === "in" ? "text-sky-300" : ""}`}>
                      {l.kind === "in" ? "$ " : ""}{l.text}
                    </div>
                  ))}
                  <div ref={endRef} />
                </div>
                <form onSubmit={(e) => { e.preventDefault(); runTerminal(query); setQuery(""); }} className="flex items-center gap-2 border-t border-slate-800 bg-slate-950 px-4 py-3 font-mono text-sm text-emerald-300">
                  <span>$</span>
                  <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false}
                    className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-emerald-900 sm:text-sm" placeholder="help" />
                </form>
              </>
            )}

            {mode === "match" && (
              <div className="flex flex-col gap-3 overflow-y-auto p-4">
                <p className="text-sm text-slate-600 dark:text-slate-400">Paste a job description. It is compared with this portfolio right in your browser; nothing is uploaded.</p>
                <textarea value={jd} onChange={(e) => setJd(e.target.value.slice(0, 20000))} rows={6} placeholder="Paste the job requirements here..."
                  className="w-full resize-y rounded-xl border border-slate-200 bg-transparent p-3 text-base outline-none focus:border-indigo-500 sm:text-sm dark:border-slate-700" />
                <button type="button" onClick={() => setResult(analyzeMatch(jd, profileText))} disabled={!jd.trim()}
                  className="self-start rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40">Analyze match</button>
                {result && (
                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                    <div className="flex items-center gap-4">
                      <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full text-xl font-black"
                        style={{ background: `conic-gradient(#6366f1 ${result.score * 3.6}deg, rgba(148,163,184,.25) 0)` }}>
                        <span className="grid h-16 w-16 place-items-center rounded-full bg-white dark:bg-slate-900">{result.score}%</span>
                      </div>
                      <p className="min-w-0 text-sm font-semibold">{result.verdict}</p>
                    </div>
                    {result.matched.length > 0 && (<div className="mt-3"><p className="mb-1 text-xs font-bold uppercase text-emerald-600">Matched</p><div className="flex flex-wrap gap-1.5">{result.matched.map((s) => <span key={s} className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">{s}</span>)}</div></div>)}
                    {result.missing.length > 0 && (<div className="mt-3"><p className="mb-1 text-xs font-bold uppercase text-amber-600">Not shown on portfolio</p><div className="flex flex-wrap gap-1.5">{result.missing.map((s) => <span key={s} className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">{s}</span>)}</div></div>)}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}