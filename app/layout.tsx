import { Caveat } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import ProfileProvider from "@/components/ProfileProvider";
import "@/app/globals.css";

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-signature",
});

export const viewport = {
  width: "device-width",
  initialScale: 1.0,
  maximumScale: 1.0,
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
        </head>
        <body className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-screen antialiased transition-colors flex flex-col justify-between">
          <ProfileProvider>{children}</ProfileProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
