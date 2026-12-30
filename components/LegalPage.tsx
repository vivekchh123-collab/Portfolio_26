import Link from "next/link";
import { SITE } from "@/lib/siteConfig";

export interface LegalSection {
  heading: string;
  body: React.ReactNode;
}

export default function LegalPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <main className="mx-auto w-full max-w-3xl pt-28 pb-12 sm:pt-32 sm:pb-16">
      <Link
        href="/"
        className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
      >
        &larr; Back to {SITE.brand}
      </Link>
      <h1 className="mt-4 break-words text-3xl font-black tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="mt-2 text-xs text-slate-500">
        Last updated: {SITE.legalUpdated}
      </p>
      <p className="mt-6 leading-relaxed text-slate-700 dark:text-slate-300">
        {intro}
      </p>
      <div className="mt-8 space-y-8">
        {sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-lg font-bold">{s.heading}</h2>
            <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {s.body}
            </div>
          </section>
        ))}
      </div>
      <p className="mt-12 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800">
        Questions about this page? Reach out through the links in the footer.
      </p>
    </main>
  );
}
