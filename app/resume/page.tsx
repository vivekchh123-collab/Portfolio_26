"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Phone,
  Mail,
  Globe,
  MapPin,
  Download,
  Lock,
  Unlock,
  Send,
  Check,
  ExternalLink,
} from "lucide-react";
import { Great_Vibes } from "next/font/google";
import { useUser } from "@clerk/nextjs";
import ResumeEditorModal, {
  ResumeData,
} from "@/components/editor/ResumeEditorModal";
import ResumeSkeleton from "@/components/Loading/ResumeSkeleton";

export const dynamic = "force-dynamic";

const signatureFont = Great_Vibes({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const formatExternalUrl = (url?: string): string => {
  if (!url) return "#";
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
};

// Splits a multi-line description into clean bullet points (one per line)
const toBullets = (text?: string): string[] =>
  (text || "")
    .split("\n")
    .map((l) => l.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);

function ResumeContent() {
  const { user } = useUser();
  const searchParams = useSearchParams();

  const viewUserId = searchParams.get("viewUser");
  const targetUserId = viewUserId || user?.id;

  const [isMounted, setIsMounted] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Access Request Form States
  const [mode, setMode] = useState<"password" | "request">("password");
  const [visitorName, setVisitorName] = useState("");
  const [requestReason, setReason] = useState("");
  const [visitorContact, setVisitorContact] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const defaultResume: ResumeData = {
    name: user?.fullName || "Portfolio Owner",
    role: "FULL-STACK SOFTWARE ENGINEER",
    aboutMe:
      "Full-stack engineer who ships production-ready web apps with Next.js, TypeScript and PostgreSQL. Strong in data structures & algorithms, clean API design, authentication, and performance-focused UI. Looking for a software engineering role where I can own features end to end and grow with a product team.",
    phone: "+91 9876543210",
    email: user?.primaryEmailAddress?.emailAddress || "contact@example.com",
    socials: [
      { id: "1", platform: "LinkedIn", url: "https://linkedin.com" },
      {
        id: "2",
        platform: "GitHub",
        url: "https://github.com/vivekchh123-collab",
      },
      {
        id: "3",
        platform: "LeetCode",
        url: "https://leetcode.com/u/vivek_chaurasiya_14/",
      },
    ],
    address: "New Delhi, India (Open to remote / relocation)",
    photoUrl:
      user?.imageUrl ||
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=1000&auto=format&fit=crop",
    skills: [
      "Languages: TypeScript, JavaScript, Python, SQL",
      "Frontend: React, Next.js (App Router), Tailwind CSS, Framer Motion",
      "Backend: Node.js, REST APIs, Supabase / PostgreSQL",
      "Auth & Security: Clerk, JWT, role-based access",
      "Tools: Git & GitHub, Vercel, CI basics, Postman",
      "CS Core: DSA, OOP, DBMS, Operating Systems, System Design basics",
      "AI-assisted development: Claude / LLM prompting, code review",
    ],
    languages: ["English (Professional)", "Hindi (Native)"],
    workExperience: [
      {
        title: "Software Engineer",
        company: "Tech Solutions",
        period: "2023 - Present",
        desc: "Built full-stack web applications with Next.js, REST APIs and real-time database integrations.\nDesigned secure authentication and role-based access flows used by multiple user types.\nImproved page load speed by optimising rendering, images and database queries (add your % here).\nCollaborated with designers and reviewers through Git pull requests and code reviews.",
      },
    ],
    projects: [
      {
        name: "Portfolio_26 - Full-Stack Portfolio Platform",
        tech: "Next.js, TypeScript, Clerk, Supabase, Tailwind CSS, Framer Motion",
        link: "https://github.com/vivekchh123-collab/Portfolio_26",
        desc: "Multi-user portfolio platform with in-browser editors for profile, projects, certificates and resume.\nPassword-protected resume with an email access-request flow (Nodemailer) and one-click PDF export.\nFully responsive: desktop navigation plus a mobile hamburger menu, dark / light theme.",
      },
    ],
    certifications: ["Add your certificate here - Issuer - Year"],
    achievements: [
      "Active problem solver on LeetCode (profile linked above)",
      "Academic performance: 8.85 CGPA (B.Tech)",
    ],
    openToWork: true,
    education: [
      {
        degree: "Bachelor of Technology",
        school: "Engineering University",
        period: "2021 - 2025",
      },
    ],
  };

  const [resumeData, setResumeData] = useState<ResumeData>(defaultResume);

  const formattedName = resumeData?.name || user?.fullName || "Portfolio Owner";
  const nameParts = formattedName.split(" ");
  const firstName = nameParts[0] || "";
  const lastName = nameParts.slice(1).join(" ") || "";

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Proactively set the document title so browser save dialogs default to the actual name
  useEffect(() => {
    if (formattedName) {
      const cleanName = formattedName.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
      document.title = `${cleanName}_Resume`;
    }
  }, [formattedName]);

  const loadResumeDataFromSupabase = useCallback(async () => {
    if (!targetUserId) {
      setIsLoading(false);
      return;
    }

    try {
      // Server decides what we may see: the owner gets the full resume, every
      // other visitor only gets name / role until the password is verified.
      const res = await fetch(
        `/api/resume?userId=${encodeURIComponent(targetUserId)}`,
      );
      if (res.ok) {
        const body = await res.json();
        if (body?.locked === false && body.resume) {
          setResumeData(body.resume as ResumeData);
          setIsAuthenticated(true);
        } else if (body?.resume) {
          setResumeData({
            name: body.resume.name,
            role: body.resume.role,
            openToWork: body.resume.openToWork,
            skills: [],
            languages: [],
            workExperience: [],
            education: [],
            projects: [],
            certifications: [],
            achievements: [],
            socials: [],
          } as ResumeData);
        }
      }
    } catch (e) {
      console.error("Failed to load resume data", e);
    } finally {
      setIsLoading(false);
    }
  }, [targetUserId]);

  useEffect(() => {
    loadResumeDataFromSupabase();

    const handleOpenEditor = () => setIsEditorOpen(true);
    window.addEventListener("open-resume-editor", handleOpenEditor);
    window.addEventListener("resume-updated", loadResumeDataFromSupabase);

    return () => {
      window.removeEventListener("open-resume-editor", handleOpenEditor);
      window.removeEventListener("resume-updated", loadResumeDataFromSupabase);
    };
  }, [loadResumeDataFromSupabase]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUserId || !passwordInput) return;
    setErrorMsg("");
    try {
      const res = await fetch("/api/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: targetUserId, password: passwordInput }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body?.resume) {
        setResumeData(body.resume as ResumeData);
        setIsAuthenticated(true);
        setPasswordInput("");
      } else {
        setErrorMsg(body?.error || "Incorrect password! Try again.");
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !visitorName.trim() ||
      !requestReason.trim() ||
      !visitorContact.trim()
    ) {
      setErrorMsg("Please fill out all fields.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const activeTargetId = targetUserId || "default";
      const response = await fetch("/api/send-access-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: activeTargetId,
          visitorName,
          reason: requestReason,
          contactNumber: visitorContact,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(
          errData.error || "Failed to dispatch email notification",
        );
      }

      setIsSubmitted(true);
    } catch (err: any) {
      console.error("Failed to send access request:", err);
      setErrorMsg(err.message || "Failed to submit request. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadPdf = () => {
    const cleanName = formattedName.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
    document.title = `${cleanName}_Resume`;

    // 100ms buffer guarantees Chromium, Safari, and Firefox update their print spooler title
    setTimeout(() => {
      window.print();
    }, 100);
  };

  if (!isMounted || isLoading) {
    return <ResumeSkeleton />;
  }

  return (
    <>
      <style jsx global>{`
        @media print {
          @page {
            margin: 0;
            size: A4 portrait;
          }
          header,
          nav,
          footer,
          button,
          .print\\:hidden {
            display: none !important;
          }
          body {
            background: #ffffff !important;
            color: #0f172a !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .printable-resume {
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            position: static !important;
            filter: none !important;
            backdrop-filter: none !important;
          }
          .resume-item {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          a.clickable-pdf-link {
            display: inline-block !important;
            position: relative !important;
            z-index: 9999 !important;
            color: #1e293b !important;
            text-decoration: underline !important;
            pointer-events: auto !important;
            cursor: pointer !important;
          }
        }
      `}</style>

      <main className="min-h-screen pt-24 pb-10 px-4 flex flex-col items-center justify-center relative z-10">
        <div className="w-full max-w-4xl flex justify-between items-center mb-6 h-10 print:hidden">
          <h1 className="text-xl font-bold dark:text-white">
            Interactive Resume
          </h1>
          <div>
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleDownloadPdf}
                suppressHydrationWarning
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 font-medium text-sm transition cursor-pointer shadow-md"
              >
                <Download size={16} />
                <span>Download / Save as PDF</span>
              </button>
            )}
          </div>
        </div>

        <div className="printable-resume relative w-full max-w-4xl bg-white text-slate-800 rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
          {!isAuthenticated && (
            <div className="absolute inset-0 z-30 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-6 print:hidden">
              <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl shadow-2xl max-w-sm w-full text-center space-y-5 text-white pointer-events-auto">
                {isSubmitted ? (
                  <div className="space-y-4 animate-in fade-in duration-300">
                    <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <Check size={24} />
                    </div>
                    <h2 className="text-xl font-bold">Request Sent!</h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Your request and contact details have been emailed
                      directly to the profile owner.
                    </p>
                  </div>
                ) : mode === "password" ? (
                  <form onSubmit={handlePasswordSubmit} className="space-y-4">
                    <div className="mx-auto w-12 h-12 rounded-full bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
                      <Lock size={24} />
                    </div>
                    <h2 className="text-2xl font-bold tracking-tight">
                      Protected Resume
                    </h2>
                    <p className="text-xs text-slate-400">
                      Please enter password to view full resume details.
                    </p>

                    <input
                      type="password"
                      placeholder="Enter password..."
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      suppressHydrationWarning
                      autoComplete="current-password"
                      className="w-full p-3 border rounded-xl text-sm bg-slate-800/90 border-slate-700 text-white placeholder-slate-500 focus:outline-indigo-500"
                    />

                    {errorMsg && (
                      <p className="text-xs text-rose-500 font-medium">
                        {errorMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      suppressHydrationWarning
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-sm transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/30"
                    >
                      <Unlock size={16} /> Unlock Resume
                    </button>

                    <button
                      type="button"
                      suppressHydrationWarning
                      onClick={() => {
                        setMode("request");
                        setErrorMsg("");
                      }}
                      className="text-xs text-indigo-400 hover:text-indigo-300 underline cursor-pointer pt-2 block mx-auto"
                    >
                      {"Don't have a password? Request Access"}
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={handleRequestSubmit}
                    className="space-y-3.5 text-left"
                  >
                    <div className="text-center space-y-1">
                      <h2 className="text-xl font-bold">Request Access</h2>
                      <p className="text-xs text-slate-400">
                        Provide your details to send a direct access request to
                        the profile owner.
                      </p>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                        Your Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. John Doe"
                        value={visitorName}
                        onChange={(e) => setVisitorName(e.target.value)}
                        suppressHydrationWarning
                        className="w-full p-2.5 border rounded-xl text-xs bg-slate-800/90 border-slate-700 text-white placeholder-slate-500 focus:outline-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                        Why do you want this?
                      </label>
                      <textarea
                        rows={2}
                        placeholder="e.g. Hiring for Software Engineer role..."
                        value={requestReason}
                        onChange={(e) => setReason(e.target.value)}
                        suppressHydrationWarning
                        className="w-full p-2.5 border rounded-xl text-xs bg-slate-800/90 border-slate-700 text-white placeholder-slate-500 focus:outline-indigo-500 resize-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                        Contact Number / Email
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. +1 234 567 8900"
                        value={visitorContact}
                        onChange={(e) => setVisitorContact(e.target.value)}
                        suppressHydrationWarning
                        className="w-full p-2.5 border rounded-xl text-xs bg-slate-800/90 border-slate-700 text-white placeholder-slate-500 focus:outline-indigo-500"
                      />
                    </div>

                    {errorMsg && (
                      <p className="text-xs text-rose-500 font-medium text-center">
                        {errorMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      suppressHydrationWarning
                      className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/30 disabled:opacity-50"
                    >
                      <Send size={14} />
                      <span>
                        {isSubmitting ? "Submitting..." : "Submit Request"}
                      </span>
                    </button>

                    <button
                      type="button"
                      suppressHydrationWarning
                      onClick={() => {
                        setMode("password");
                        setErrorMsg("");
                      }}
                      className="text-xs text-slate-400 hover:text-white underline cursor-pointer pt-1 block mx-auto text-center"
                    >
                      Back to Password Entry
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          <div
            className={`grid grid-cols-1 md:grid-cols-12 md:min-h-[1000px] ${
              !isAuthenticated
                ? "filter blur-md select-none pointer-events-none print:filter-none print:pointer-events-auto"
                : ""
            }`}
          >
            {/* Left Column */}
            <div className="md:col-span-5 bg-[#f3e5e3] p-6 sm:p-8 flex flex-col gap-8 border-r border-slate-200/50">
              {resumeData?.photoUrl && (
                <div className="p-3 bg-white shadow-md rounded-xl inline-block mx-auto">
                  <div className="w-48 h-56 overflow-hidden border-2 border-[#d9b8b3]">
                    <img
                      src={resumeData.photoUrl}
                      alt={formattedName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              {resumeData?.aboutMe && (
                <div className="space-y-3">
                  <h3 className="bg-white py-1 px-4 text-center font-bold tracking-widest text-sm text-slate-800 uppercase shadow-sm">
                    ABOUT ME
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed text-justify px-1">
                    {resumeData.aboutMe}
                  </p>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="bg-white py-1 px-4 text-center font-bold tracking-widest text-sm text-slate-800 uppercase shadow-sm">
                  CONTACT &amp; SOCIALS
                </h3>
                <div className="space-y-2.5 text-xs text-slate-700 px-1">
                  {resumeData?.phone && (
                    <div className="flex items-center gap-3">
                      <Phone size={14} className="text-[#a87068] shrink-0" />
                      <a
                        href={`tel:${resumeData.phone.replace(/\s+/g, "")}`}
                        className="clickable-pdf-link hover:text-[#a87068] transition"
                      >
                        {resumeData.phone}
                      </a>
                    </div>
                  )}

                  {resumeData?.email && (
                    <div className="flex items-center gap-3">
                      <Mail size={14} className="text-[#a87068] shrink-0" />
                      <a
                        href={`mailto:${resumeData.email.trim()}`}
                        className="clickable-pdf-link hover:text-[#a87068] transition"
                      >
                        {resumeData.email}
                      </a>
                    </div>
                  )}

                  {resumeData?.address && (
                    <p className="flex items-center gap-3">
                      <MapPin size={14} className="text-[#a87068] shrink-0" />
                      <span>{resumeData.address}</span>
                    </p>
                  )}

                  {resumeData?.socials && resumeData.socials.length > 0 && (
                    <div className="pt-2 border-t border-[#e2cac7] space-y-2.5">
                      {resumeData.socials.map((social) => {
                        const cleanHref = formatExternalUrl(social.url);
                        return (
                          <div key={social.id} className="flex items-center">
                            <span className="flex items-center gap-2">
                              <Globe
                                size={14}
                                className="text-[#a87068] shrink-0"
                              />
                              <a
                                href={cleanHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="clickable-pdf-link font-semibold hover:text-[#a87068] transition"
                              >
                                {social.platform || "Website"}
                              </a>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {resumeData?.skills && resumeData.skills.length > 0 && (
                <div className="space-y-3">
                  <h3 className="bg-white py-1 px-4 text-center font-bold tracking-widest text-sm text-slate-800 uppercase shadow-sm">
                    SKILLS
                  </h3>
                  <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1.5 pr-1">
                    {resumeData.skills.map((skill, index) => (
                      <li key={index}>{skill}</li>
                    ))}
                  </ul>
                </div>
              )}

              {resumeData?.languages && resumeData.languages.length > 0 && (
                <div className="space-y-3">
                  <h3 className="bg-white py-1 px-4 text-center font-bold tracking-widest text-sm text-slate-800 uppercase shadow-sm">
                    LANGUAGES
                  </h3>
                  <ul className="list-disc list-inside text-xs text-slate-700 space-y-1.5 px-2">
                    {resumeData.languages.map((lang, index) => (
                      <li key={index}>{lang}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Right Column */}
            <div className="md:col-span-7 p-6 sm:p-10 bg-white flex flex-col gap-8">
              <div className="space-y-1 pt-4">
                <h1
                  className={`text-6xl text-slate-900 ${signatureFont.className}`}
                >
                  {firstName}
                </h1>
                {lastName && (
                  <h2 className="text-2xl font-bold tracking-[0.25em] text-slate-900 uppercase">
                    {lastName}
                  </h2>
                )}
                <div className="w-full h-[3px] bg-[#e6cecb] my-3" />
                {resumeData?.role && (
                  <p className="text-xs font-bold tracking-[0.2em] text-slate-700 uppercase">
                    {resumeData.role}
                  </p>
                )}
                {resumeData?.openToWork && (
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 print:hidden" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                    </span>
                    Open to work
                  </span>
                )}
              </div>

              {resumeData?.workExperience &&
                resumeData.workExperience.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="bg-[#f3e5e3] py-1.5 px-4 font-bold tracking-widest text-sm text-slate-800 uppercase">
                      WORK EXPERIENCE
                    </h3>
                    <div className="space-y-5 px-1">
                      {resumeData.workExperience.map((item, index) => (
                        <div key={index} className="resume-item space-y-1">
                          <h4 className="text-xs font-bold text-slate-900 uppercase">
                            {item.title}
                          </h4>
                          <p className="text-[11px] font-semibold text-slate-600">
                            {item.company}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {item.period}
                          </p>
                          {toBullets(item.desc).length > 1 ? (
                            <ul className="list-disc pl-4 mt-1.5 space-y-1 text-xs text-slate-600 leading-relaxed">
                              {toBullets(item.desc).map((line, i) => (
                                <li key={i}>{line}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-slate-600 leading-relaxed mt-1">
                              {item.desc}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {resumeData?.projects && resumeData.projects.length > 0 && (
                <div className="space-y-4">
                  <h3 className="bg-[#f3e5e3] py-1.5 px-4 font-bold tracking-widest text-sm text-slate-800 uppercase">
                    PROJECTS
                  </h3>
                  <div className="space-y-5 px-1">
                    {resumeData.projects.map((project, index) => (
                      <div key={index} className="resume-item space-y-1">
                        <div className="flex items-start justify-between gap-3">
                          <h4 className="text-xs font-bold text-slate-900">
                            {project.name}
                          </h4>
                          {project.link && project.link !== "https://" && (
                            <a
                              href={formatExternalUrl(project.link)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="clickable-pdf-link shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold text-[#a87068] hover:underline"
                            >
                              Link <ExternalLink size={10} />
                            </a>
                          )}
                        </div>
                        {project.tech && (
                          <p className="text-[10px] font-semibold text-slate-500">
                            {project.tech}
                          </p>
                        )}
                        <ul className="list-disc pl-4 mt-1 space-y-1 text-xs text-slate-600 leading-relaxed">
                          {toBullets(project.desc).map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {resumeData?.certifications &&
                resumeData.certifications.filter(Boolean).length > 0 && (
                  <div className="space-y-3 resume-item">
                    <h3 className="bg-[#f3e5e3] py-1.5 px-4 font-bold tracking-widest text-sm text-slate-800 uppercase">
                      CERTIFICATIONS
                    </h3>
                    <ul className="list-disc pl-6 pr-1 space-y-1 text-xs text-slate-600">
                      {resumeData.certifications.filter(Boolean).map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

              {resumeData?.achievements &&
                resumeData.achievements.filter(Boolean).length > 0 && (
                  <div className="space-y-3 resume-item">
                    <h3 className="bg-[#f3e5e3] py-1.5 px-4 font-bold tracking-widest text-sm text-slate-800 uppercase">
                      ACHIEVEMENTS
                    </h3>
                    <ul className="list-disc pl-6 pr-1 space-y-1 text-xs text-slate-600">
                      {resumeData.achievements.filter(Boolean).map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}

              {resumeData?.education && resumeData.education.length > 0 && (
                <div className="space-y-4 pb-6">
                  <h3 className="bg-[#f3e5e3] py-1.5 px-4 font-bold tracking-widest text-sm text-slate-800 uppercase">
                    EDUCATION
                  </h3>
                  <div className="space-y-4 px-1">
                    {resumeData.education.map((item, index) => (
                      <div key={index} className="resume-item space-y-0.5">
                        <h4 className="text-xs font-bold text-slate-900 uppercase">
                          {item.degree}
                        </h4>
                        <p className="text-[11px] text-slate-600">
                          {item.school}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {item.period}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <ResumeEditorModal
          isOpen={isEditorOpen}
          onClose={() => setIsEditorOpen(false)}
          resumeData={resumeData}
          setResumeData={setResumeData}
        />
      </main>
    </>
  );
}

export default function ResumePage() {
  return (
    <Suspense fallback={<ResumeSkeleton />}>
      <ResumeContent />
    </Suspense>
  );
}
