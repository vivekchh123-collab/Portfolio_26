import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { SITE } from "@/lib/siteConfig";

export const metadata: Metadata = { title: "Terms of Service" };

export default function Page() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={`By using ${SITE.brand} you agree to these terms. If you do not agree, please do not use the site.`}
      sections={[
        {
          heading: "Using the site",
          body: (
            <p>
              You may browse portfolios freely. Account features require you to
              sign in and keep your account secure. You are responsible for
              activity under your account.
            </p>
          ),
        },
        {
          heading: "Your content",
          body: (
            <p>
              You keep ownership of what you upload. You give the site
              permission to store and display it as part of your portfolio. Only
              upload content you have the right to share, and do not include
              other people&apos;s private information.
            </p>
          ),
        },
        {
          heading: "Acceptable use",
          body: (
            <p>
              Do not attempt to break, probe or overload the site, access other
              people&apos;s data, post unlawful, abusive or misleading content,
              or send spam through comments or access requests. We may remove
              content or restrict accounts that break these rules.
            </p>
          ),
        },
        {
          heading: "Showcased work",
          body: (
            <p>
              Projects and certificates shown here belong to their owners and
              are displayed for demonstration. Do not copy them without
              permission.
            </p>
          ),
        },
        {
          heading: "No warranty",
          body: (
            <p>
              The site is provided &quot;as is&quot; and may change or be
              unavailable at times. To the extent allowed by law, we are not
              liable for losses arising from its use.
            </p>
          ),
        },
        {
          heading: "Changes",
          body: (
            <p>
              We may update these terms. Continued use after an update means you
              accept the new version.
            </p>
          ),
        },
      ]}
    />
  );
}
