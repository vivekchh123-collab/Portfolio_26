import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { SITE } from "@/lib/siteConfig";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Page() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={`${SITE.brand} is a personal portfolio platform. This page explains what information the site handles, why, and who helps us handle it. We do not sell personal information and we do not show advertising.`}
      sections={[
        {
          heading: "Information we handle",
          body: (
            <>
              <p>
                <strong>Account details.</strong> If you create an account,
                sign-in is run by Clerk. This includes your name, email address
                and sign-in method (for example Google).
              </p>
              <p>
                <strong>Portfolio content.</strong> Account owners can save a
                profile, bio, images, links, projects, certificates and resume
                details. Public portfolio content is visible to visitors. Resume
                contact details are shown only after the correct password is
                entered.
              </p>
              <p>
                <strong>Visitor activity.</strong> If you like, follow or
                comment, we store the action and the name and text you enter.
                Please do not put sensitive information in comments.
              </p>
              <p>
                <strong>Access requests.</strong> If you request resume access,
                the details you enter are emailed to the portfolio owner.
              </p>
            </>
          ),
        },
        {
          heading: "How information is used",
          body: (
            <p>
              To run your account, display portfolio content, protect the
              resume, deliver access-request emails, and keep the site secure
              (for example, limiting abusive traffic).
            </p>
          ),
        },
        {
          heading: "Service providers",
          body: (
            <>
              <p>
                We rely on these providers to operate the site:{" "}
                <strong>Clerk</strong> (authentication),{" "}
                <strong>Supabase</strong> (database), <strong>Vercel</strong>{" "}
                (hosting) and <strong>Gmail</strong> (sending access-request
                emails). They process data on our behalf under their own terms
                and privacy policies.
              </p>
            </>
          ),
        },
        {
          heading: "IP addresses and logs",
          body: (
            <p>
              Your IP address is used briefly in server memory to rate-limit
              requests. We do not save it in our database. Our hosting provider
              may keep standard request logs.
            </p>
          ),
        },
        {
          heading: "Cookies and browser storage",
          body: (
            <p>
              Clerk sets cookies that are needed to keep you signed in. The site
              also stores a small flag in your browser session so the welcome
              animation plays once per visit. We do not use advertising or
              tracking cookies.
            </p>
          ),
        },
        {
          heading: "Passwords",
          body: (
            <p>
              Resume passwords are stored only as salted hashes, never in plain
              text.
            </p>
          ),
        },
        {
          heading: "Your choices",
          body: (
            <p>
              You can edit or remove your portfolio content from the editor
              while signed in. To ask for your account data or comments to be
              deleted, contact us using the footer links.
            </p>
          ),
        },
        {
          heading: "Changes",
          body: (
            <p>
              We may update this policy. The date at the top shows the latest
              version.
            </p>
          ),
        },
      ]}
    />
  );
}
