import type { Metadata, Viewport } from "next";
import { Caveat } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import ProfileProvider from "@/components/ProfileProvider";
import ScrollEffects from "@/components/ScrollEffects";
import Constellation from "@/components/Constellation";
import "@/app/globals.css";

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-signature",
});

// Pinch-zoom is intentionally NOT disabled (accessibility + Google mobile-friendly checks).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
};

const siteTitle = "Vivek Chaurasiya | Full-Stack Developer Portfolio";
const siteDescription =
  "Portfolio of Vivek Chaurasiya - full-stack developer building fast, accessible web apps with Next.js, TypeScript and Supabase. View projects, certificates and resume.";

export const metadata: Metadata = {
  title: { default: siteTitle, template: "%s | Vivek Chaurasiya" },
  description: siteDescription,
  keywords: [
    "Vivek Chaurasiya",
    "portfolio",
    "full-stack developer",
    "Next.js developer",
    "React",
    "TypeScript",
    "software engineer",
  ],
  openGraph: {
    type: "website",
    title: siteTitle,
    description: siteDescription,
    siteName: "Vivek Chaurasiya Portfolio",
  },
  twitter: {
    card: "summary",
    title: siteTitle,
    description: siteDescription,
  },
};

// Structured data helps Google show a rich "Person" result for recruiters.
const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Vivek Chaurasiya",
  jobTitle: "Full-Stack Software Engineer",
  sameAs: [
    "https://github.com/vivekchh123-collab",
    "https://leetcode.com/u/vivek_chaurasiya_14/",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html
        lang="en"
        className={`${caveat.variable} dark`}
        suppressHydrationWarning
      >
        <head>
          <link rel="icon" href="/icon.png" type="image/png" />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
          />
        </head>
        <body className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-screen antialiased transition-colors flex flex-col justify-between">
          <Constellation />
          <ScrollEffects />
          <ProfileProvider>{children}</ProfileProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
