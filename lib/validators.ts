import {
  cleanId,
  cleanImage,
  cleanLine,
  cleanStringList,
  cleanText,
  cleanUrl,
} from "@/lib/security";

/** Strict allow-lists: only known fields survive, each clamped & sanitised. */

export function validateHome(d: any) {
  const semesters = Array.isArray(d?.semester_grades) ? d.semester_grades : [];
  return {
    username: cleanLine(d?.username, 40)
      .replace(/^@+/, "")
      .replace(/[^A-Za-z0-9._-]/g, ""),
    name: cleanLine(d?.name, 80),
    role: cleanLine(d?.role, 120),
    bio: cleanText(d?.bio, 3000),
    signature: cleanLine(d?.signature, 40),
    profile_img: cleanImage(d?.profile_img),
    total_cgpa: cleanLine(d?.total_cgpa, 10),
    semester_grades: semesters
      .slice(0, 12)
      .map((s: any) => ({
        label: cleanLine(s?.label, 30),
        score: cleanLine(s?.score, 10),
      }))
      .filter((s: any) => s.label && s.score),
  };
}

export function validateProjects(d: any) {
  if (!Array.isArray(d)) return null;
  return d.slice(0, 30).map((p: any) => ({
    id: cleanId(p?.id) || cryptoId(),
    name: cleanLine(p?.name, 120),
    description: cleanText(p?.description, 1500),
    appUrl: cleanUrl(p?.appUrl),
    techStack: cleanStringList(p?.techStack, 20, 40),
    images: (Array.isArray(p?.images) ? p.images : [])
      .slice(0, 8)
      .map((i: unknown) => cleanImage(i))
      .filter(Boolean),
  }));
}

export function validateCertificates(d: any) {
  if (!Array.isArray(d)) return null;
  return d.slice(0, 50).map((c: any) => ({
    id: cleanId(c?.id) || cryptoId(),
    title: cleanLine(c?.title, 150),
    issuer: cleanLine(c?.issuer, 120),
    issueDate: cleanLine(c?.issueDate, 40),
    description: cleanText(c?.description, 1500),
    credentialUrl: cleanUrl(c?.credentialUrl),
    images: (Array.isArray(c?.images) ? c.images : [])
      .slice(0, 8)
      .map((i: unknown) => cleanImage(i))
      .filter(Boolean),
  }));
}

export function validateLinks(d: any) {
  if (!Array.isArray(d)) return null;
  return d
    .slice(0, 20)
    .map((l: any) => ({
      id: cleanId(l?.id) || cryptoId(),
      title: cleanLine(l?.title, 60),
      url: cleanUrl(l?.url),
      icon: cleanImage(l?.icon, 300_000),
    }))
    .filter((l: any) => l.title && l.url);
}

/** Returns resume data WITHOUT the password (handled separately, hashed). */
export function validateResume(d: any) {
  const list = (v: unknown, n: number, m: number) => cleanStringList(v, n, m);
  return {
    name: cleanLine(d?.name, 80),
    role: cleanLine(d?.role, 120),
    aboutMe: cleanText(d?.aboutMe, 2000),
    phone: cleanLine(d?.phone, 30),
    email: cleanLine(d?.email, 120),
    address: cleanLine(d?.address, 160),
    photoUrl: cleanImage(d?.photoUrl),
    socials: (Array.isArray(d?.socials) ? d.socials : [])
      .slice(0, 12)
      .map((s: any) => ({
        id: cleanId(s?.id) || cryptoId(),
        platform: cleanLine(s?.platform, 40),
        url: cleanUrl(s?.url),
      }))
      .filter((s: any) => s.platform && s.url),
    skills: list(d?.skills, 40, 160),
    languages: list(d?.languages, 12, 60),
    certifications: list(d?.certifications, 30, 200),
    achievements: list(d?.achievements, 30, 240),
    openToWork: d?.openToWork === true,
    workExperience: (Array.isArray(d?.workExperience) ? d.workExperience : [])
      .slice(0, 15)
      .map((w: any) => ({
        title: cleanLine(w?.title, 120),
        company: cleanLine(w?.company, 120),
        period: cleanLine(w?.period, 60),
        desc: cleanText(w?.desc, 2000),
      })),
    education: (Array.isArray(d?.education) ? d.education : [])
      .slice(0, 10)
      .map((e: any) => ({
        degree: cleanLine(e?.degree, 120),
        school: cleanLine(e?.school, 160),
        period: cleanLine(e?.period, 60),
      })),
    projects: (Array.isArray(d?.projects) ? d.projects : [])
      .slice(0, 15)
      .map((p: any) => ({
        name: cleanLine(p?.name, 140),
        tech: cleanLine(p?.tech, 200),
        link: cleanUrl(p?.link),
        desc: cleanText(p?.desc, 1500),
      })),
  };
}

/** Fields visible to anyone before the resume is unlocked. */
export function publicResumeView(r: any) {
  return {
    name: r?.name || "",
    role: r?.role || "",
    openToWork: r?.openToWork === true,
  };
}

function cryptoId() {
  return globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}
