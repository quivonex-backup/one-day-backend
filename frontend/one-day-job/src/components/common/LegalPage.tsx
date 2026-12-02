import { Link } from "react-router";
import {
  ArrowRight,
  FileText,
  ShieldCheck,
} from "lucide-react";

export interface LegalSection {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
}

interface LegalPageProps {
  title: string;
  accentTitle: string;
  description: string;
  sections: LegalSection[];
  otherPolicy: string;
  otherPolicyLabel: string;
}

export default function LegalPage({
  title,
  accentTitle,
  description,
  sections,
  otherPolicy,
  otherPolicyLabel,
}: LegalPageProps) {
  const isPrivacyPolicy = title === "Privacy Policy";

  return (
    <main className="min-h-screen bg-surface-page text-content-primary">
      {/* Hero */}

      <section className="relative overflow-hidden bg-gradient-to-br from-brand-dark to-brand-primary px-4 py-5 text-white sm:px-6 sm:py-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-white/5 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-16 h-52 w-52 rounded-full bg-brand-orange/15 blur-3xl" />

        <div className="relative mx-auto max-w-7xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-brand-light">
            {isPrivacyPolicy ? (
              <ShieldCheck
                size={14}
                className="text-brand-orange"
              />
            ) : (
              <FileText
                size={14}
                className="text-brand-orange"
              />
            )}
            OneDayWork policies
          </span>

          <div className="mt-3">
            <h1 className="max-w-3xl text-xl font-bold tracking-tight sm:text-3xl sm:leading-tight">
              {title}
              <span className="mt-0.5 block text-brand-orange">
                {accentTitle}
              </span>
            </h1>

            <p className="mt-1.5 max-w-3xl text-xs leading-5 text-brand-light sm:text-sm sm:leading-6">
              {description}
            </p>
          </div>
        </div>
      </section>

      {/* Page content */}

      <div className="mx-auto grid max-w-7xl gap-5 px-3 py-5 sm:px-6 sm:py-8 lg:grid-cols-[255px_minmax(0,1fr)] lg:gap-6">
        {/* Navigation sidebar */}

        <aside className="h-fit rounded-ui-card border border-line-default bg-white p-4 shadow-ui-card lg:sticky lg:top-24">
          <div className="flex items-center gap-2 border-b border-line-default pb-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand-primary">
              {isPrivacyPolicy ? (
                <ShieldCheck size={16} />
              ) : (
                <FileText size={16} />
              )}
            </span>

            <div>
              <h2 className="text-sm font-bold text-brand-dark">
                On this page
              </h2>
              <p className="text-[11px] text-content-muted">
                Quick navigation
              </p>
            </div>
          </div>

          <nav
            aria-label={`${title} sections`}
            className="mt-3"
          >
            <ol className="max-h-[280px] space-y-1 overflow-y-auto pr-1 lg:max-h-[calc(100vh-250px)]">
              {sections.map((section, index) => (
                <li key={section.title}>
                  <a
                    className="group flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs font-medium leading-5 text-content-secondary transition hover:bg-brand-light hover:text-brand-primary"
                    href={`#policy-section-${index + 1}`}
                  >
                    <span className="mt-0.5 text-[10px] font-bold text-brand-orange">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <span>{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="mt-4 border-t border-line-default pt-3">
            <Link
              className="inline-flex w-full items-center justify-between gap-2 rounded-ui-input bg-brand-light px-3 py-2.5 text-xs font-bold text-brand-primary transition hover:bg-brand-primary hover:text-white"
              to={otherPolicy}
            >
              {otherPolicyLabel}
              <ArrowRight size={15} />
            </Link>
          </div>
        </aside>

        {/* Policy information */}

        <article className="min-w-0 rounded-ui-card border border-line-default bg-white p-4 shadow-ui-card sm:p-6 lg:p-8">
          <div className="flex gap-3 rounded-ui-input border border-brand-orange/20 bg-brand-orange/10 p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-orange shadow-sm">
              {isPrivacyPolicy ? (
                <ShieldCheck size={18} />
              ) : (
                <FileText size={18} />
              )}
            </span>

            <div>
              <p className="text-sm font-bold text-brand-dark">
                Please read this policy carefully
              </p>

              <p className="mt-1 text-xs leading-5 text-content-secondary sm:text-sm">
                This information explains how OneDayWork works and what you
                can expect while using worker and contractor features.
              </p>
            </div>
          </div>

          <div className="mt-6 divide-y divide-line-default">
            {sections.map((section, index) => (
              <section
                key={section.title}
                className="scroll-mt-24 py-5 first:pt-0 last:pb-0 sm:py-6"
                id={`policy-section-${index + 1}`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-light text-xs font-bold text-brand-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div className="min-w-0 flex-1">
                    <h2 className="pt-1 text-base font-bold text-brand-dark sm:text-lg">
                      {section.title}
                    </h2>

                    {section.paragraphs?.map((paragraph) => (
                      <p
                        key={paragraph}
                        className="mt-3 text-sm leading-7 text-content-secondary"
                      >
                        {paragraph}
                      </p>
                    ))}

                    {section.bullets && (
                      <ul className="mt-3 space-y-2.5">
                        {section.bullets.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex items-start gap-2.5 text-sm leading-6 text-content-secondary"
                          >
                            <span
                              aria-hidden="true"
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-orange"
                            />

                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>
            ))}
          </div>

          <div className="mt-7 flex flex-col gap-3 rounded-ui-card border border-brand-light bg-surface-page p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-brand-dark">
                Related policy
              </p>

              <p className="mt-1 text-xs leading-5 text-content-secondary sm:text-sm">
                Please also review our{" "}
                {otherPolicyLabel.toLowerCase()} for further information
                about using OneDayWork.
              </p>
            </div>

            <Link
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-ui-input bg-brand-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-brand-hover"
              to={otherPolicy}
            >
              View {otherPolicyLabel}
              <ArrowRight size={15} />
            </Link>
          </div>
        </article>
      </div>
    </main>
  );
}