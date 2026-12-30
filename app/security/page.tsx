import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { SITE } from "@/lib/siteConfig";

export const metadata: Metadata = { title: "Security" };

export default function Page() {
  return (
    <LegalPage
      title="Security"
      intro={`Security is built into how ${SITE.brand} works. This page summarises the main protections and how to report a problem.`}
      sections={[
        {
          heading: "How data is protected",
          body: (
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Sign-in is handled by Clerk. Saving a profile requires a valid
                session and only your own profile can be changed.
              </li>
              <li>
                The database allows the public website to read only
                non-sensitive fields. Writes go through checked server routes.
              </li>
              <li>
                Resume passwords are verified on the server and stored as salted
                hashes. Repeated wrong guesses are blocked.
              </li>
              <li>
                User input is validated, links are limited to http/https, and
                uploaded images are restricted to safe formats.
              </li>
              <li>
                Security headers (content security policy, frame protection,
                strict transport security) are enabled.
              </li>
              <li>
                Comments, likes and email requests are rate limited to reduce
                abuse.
              </li>
            </ul>
          ),
        },
        {
          heading: "Reporting a vulnerability",
          body: (
            <>
              <p>
                If you find a security issue, please tell us privately before
                sharing it publicly, and give enough detail to reproduce it. Do
                not access other people&apos;s data or disrupt the service while
                testing.
              </p>
              <p>
                Contact: message us through the{" "}
                <a
                  className="text-indigo-600 underline dark:text-indigo-400"
                  href={SITE.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub profile
                </a>
                {SITE.contactEmail ? (
                  <>
                    {" "}
                    or email{" "}
                    <a
                      className="text-indigo-600 underline dark:text-indigo-400"
                      href={`mailto:${SITE.contactEmail}`}
                    >
                      {SITE.contactEmail}
                    </a>
                  </>
                ) : null}
                . We will acknowledge reports and fix valid issues as quickly as
                we can.
              </p>
            </>
          ),
        },
        {
          heading: "Limits",
          body: (
            <p>
              No online service can promise perfect security. This is a personal
              project and has not been through a formal third-party audit.
            </p>
          ),
        },
      ]}
    />
  );
}
