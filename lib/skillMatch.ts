// Pure, dependency-free helpers for the Job Match Analyzer.
// Everything runs in the visitor's browser: nothing is sent anywhere.

const VOCAB: string[] = [
  "javascript",
  "typescript",
  "react",
  "next.js",
  "node.js",
  "express",
  "html",
  "css",
  "tailwind",
  "redux",
  "vue",
  "angular",
  "svelte",
  "graphql",
  "rest",
  "api",
  "websocket",
  "python",
  "java",
  "c++",
  "c#",
  "go",
  "rust",
  "php",
  "sql",
  "mysql",
  "postgresql",
  "mongodb",
  "redis",
  "supabase",
  "firebase",
  "prisma",
  "docker",
  "kubernetes",
  "aws",
  "azure",
  "gcp",
  "vercel",
  "linux",
  "git",
  "github",
  "ci/cd",
  "jenkins",
  "testing",
  "jest",
  "cypress",
  "playwright",
  "figma",
  "ui/ux",
  "responsive",
  "accessibility",
  "seo",
  "performance",
  "microservices",
  "authentication",
  "oauth",
  "jwt",
  "clerk",
  "machine learning",
  "deep learning",
  "nlp",
  "tensorflow",
  "pytorch",
  "pandas",
  "numpy",
  "data structures",
  "algorithms",
  "system design",
  "oop",
  "agile",
  "scrum",
  "devops",
  "full-stack",
  "frontend",
  "backend",
  "mobile",
  "react native",
  "flutter",
  "android",
  "ios",
  "kotlin",
  "swift",
  "tableau",
  "power bi",
  "excel",
  "statistics",
  "llm",
  "openai",
  "langchain",
  "blockchain",
  "solidity",
  "cybersecurity",
];

const ALIASES: Record<string, string> = {
  nextjs: "next.js",
  "next js": "next.js",
  nodejs: "node.js",
  "node js": "node.js",
  reactjs: "react",
  "react.js": "react",
  ts: "typescript",
  js: "javascript",
  postgres: "postgresql",
  mongo: "mongodb",
  k8s: "kubernetes",
  "amazon web services": "aws",
  "google cloud": "gcp",
  "full stack": "full-stack",
  "front-end": "frontend",
  "front end": "frontend",
  "back-end": "backend",
  "back end": "backend",
  tailwindcss: "tailwind",
  restful: "rest",
  "ui ux": "ui/ux",
  cicd: "ci/cd",
  "ci cd": "ci/cd",
  ml: "machine learning",
  dsa: "data structures",
};

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Returns the set of vocabulary skills mentioned in `text`. */
export function extractSkills(text: string): string[] {
  const t = " " + text.toLowerCase().replace(/[\r\n\t]+/g, " ") + " ";
  const found = new Set<string>();
  const terms = [...VOCAB, ...Object.keys(ALIASES)];
  for (const term of terms) {
    const re = new RegExp(
      `(^|[^a-z0-9+#.])${escapeRe(term)}(?![a-z0-9+#])`,
      "i",
    );
    if (re.test(t)) found.add(ALIASES[term] ?? term);
  }
  return [...found];
}

export interface MatchResult {
  score: number; // 0-100
  matched: string[];
  missing: string[];
  jdSkills: string[];
  verdict: string;
}

export function analyzeMatch(
  jobText: string,
  profileText: string,
): MatchResult {
  const jdSkills = extractSkills(jobText.slice(0, 20000));
  const mine = new Set(extractSkills(profileText.slice(0, 50000)));
  const matched = jdSkills.filter((s) => mine.has(s));
  const missing = jdSkills.filter((s) => !mine.has(s));
  const score = jdSkills.length
    ? Math.round((matched.length / jdSkills.length) * 100)
    : 0;
  let verdict = "Paste a job description to begin.";
  if (jdSkills.length === 0 && jobText.trim().length > 0)
    verdict =
      "No known tech keywords found. Try pasting the full requirements section.";
  else if (jdSkills.length > 0)
    verdict =
      score >= 75
        ? "Strong match. Vivek's work lines up closely with this role."
        : score >= 50
          ? "Good match with a few gaps that are quick to learn."
          : score >= 25
            ? "Partial match. Core overlap exists, several skills to add."
            : "Low overlap on listed technologies.";
  return { score, matched, missing, jdSkills, verdict };
}
