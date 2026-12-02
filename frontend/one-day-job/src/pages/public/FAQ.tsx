import { useMemo, useState } from "react";
import { Link } from "react-router";
import SEO from "../../components/common/SEO";
import {
  ArrowRight,
  ChevronDown,
  CircleHelp,
  Search,
  X,
} from "lucide-react";

type FaqCategory =
  | "Account & OTP"
  | "Jobs & applications"
  | "Job posting & support";

interface FaqItem {
  category: FaqCategory;
  question: string;
  answer: string;
}

// Frequently asked questions for workers and employers.
const FAQ_ITEMS: FaqItem[] = [
  {
    category: "Account & OTP",
    question: "How do I log in to One Day Job?",
    answer:
      "Open Login from the Navbar, choose Email OTP or Mobile OTP, enter your email address or mobile number, and verify the received six-digit code. No password is required.",
  },
  {
    category: "Account & OTP",
    question: "Is my email address mandatory?",
    answer:
      "For OTP login, you can choose either an email address or a mobile number.",
  },
  {
    category: "Account & OTP",
    question: "Why am I not receiving Email OTP?",
    answer:
      "Check the entered email address, your inbox and spam folder, and try Resend OTP when appropriate. If the issue continues, visit the Help & Support page.",
  },
  {
    category: "Account & OTP",
    question: "Why am I not receiving Mobile OTP?",
    answer:
      "Check your mobile number and network connection. Try resending the OTP or use Email OTP where available.",
  },
  {
    category: "Account & OTP",
    question: "Do I need separate accounts to apply and post jobs?",
    answer:
      "No. Use one account and the same profile to apply for jobs and create job posts.",
  },
  {
    category: "Account & OTP",
    question: "Can I find jobs and hire employees using one account?",
    answer:
      "The platform is designed to let you select Find Jobs, Hire Employees, or both after OTP authentication. Each activity may require a completed profile and applicable permissions.",
  },
  {
    category: "Jobs & applications",
    question: "How can I apply for a daily wage job?",
    answer:
      "Visit Find Jobs, review a published vacancy, log in with OTP if necessary, complete your Employee profile, and submit an application.",
  },
  {
    category: "Jobs & applications",
    question: "Can I apply to my own job?",
    answer:
      "No. You can manage your own job posts and review their applicants, but you cannot apply to those jobs.",
  },
  {
    category: "Jobs & applications",
    question: "Where can I track my applications?",
    answer:
      "Open My Applications to view application statuses. Job posters can review applicants through their account navigation.",
  },
  {
    category: "Job posting & support",
    question: "How can employers post jobs?",
    answer:
      "Enable Hire Employees in your profile, complete the required Employer details, and use the employer workspace to prepare job postings.",
  },
  {
    category: "Job posting & support",
    question: "When will my job become visible?",
    answer:
      "New job posts are sent for admin approval. Approved, published jobs appear in the public job listings.",
  },
  {
    category: "Job posting & support",
    question: "Where can I find help with my account?",
    answer:
      "Visit the Contact page for help with OTP login, job applications, hiring and account privacy.",
  },
];

const CATEGORY_ORDER: FaqCategory[] = [
  "Account & OTP",
  "Jobs & applications",
  "Job posting & support",
];

// Keep structured data synchronized with the visible FAQ content.
const FAQ_STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: {
      "@type": "Answer",
      text: answer,
    },
  })),
};

const FIRST_QUESTION = FAQ_ITEMS[0]?.question ?? null;

export default function FAQ() {
  const [search, setSearch] = useState("");
  const [openQuestion, setOpenQuestion] = useState<string | null>(
    FIRST_QUESTION,
  );

  const visibleItems = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    if (!searchText) return FAQ_ITEMS;

    return FAQ_ITEMS.filter((item) =>
      `${item.question} ${item.answer}`.toLowerCase().includes(searchText),
    );
  }, [search]);

  const groupedItems = useMemo(
    () =>
      CATEGORY_ORDER.map((category) => ({
        category,
        items: visibleItems.filter((item) => item.category === category),
      })).filter((group) => group.items.length > 0),
    [visibleItems],
  );

  return (
    <main className="min-h-screen bg-surface-page">
      <SEO
        title="Frequently Asked Questions - Jobs & Hiring"
        description="Find answers about One Day Job, daily wage jobs, hiring local workers, OTP login, job applications and account support in Maharashtra."
        canonicalPath="/faqs"
        structuredData={FAQ_STRUCTURED_DATA}
      />

      <section className="overflow-hidden bg-gradient-to-br from-brand-dark to-brand-primary px-4 py-7 text-white sm:px-6 sm:py-10">
        <div className="mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-light">
            <CircleHelp size={15} className="text-brand-orange" />
            Help Center
          </span>

          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-[32px] sm:leading-tight">
            Frequently Asked Questions
          </h1>

          <p className="mx-auto mt-2 max-w-2xl text-[13px] leading-5 text-brand-light sm:text-sm sm:leading-6">
            Find answers about daily wage jobs, hiring local workers, OTP login and job applications in Pune, Satara and across Maharashtra.
          </p>

          <label className="relative mx-auto mt-5 block max-w-xl text-left">
            <span className="sr-only">Search frequently asked questions</span>
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-primary"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setOpenQuestion(null);
              }}
              placeholder="Search OTP, applications, job posting..."
              className="w-full rounded-ui-input border border-line-default bg-white py-2.5 pl-10 pr-10 text-[13px] text-content-primary shadow-sm outline-none placeholder:text-content-muted focus:border-brand-primary focus:ring-2 focus:ring-brand-light [&::-webkit-search-cancel-button]:appearance-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setOpenQuestion(FIRST_QUESTION);
                }}
                aria-label="Clear FAQ search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-content-muted transition hover:bg-surface-muted hover:text-brand-dark"
              >
                <X size={17} />
              </button>
            )}
          </label>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-3 py-5 sm:px-6 sm:py-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-employer-dark">
              Support topics
            </p>
            <h2 className="mt-1 text-base font-bold text-brand-dark sm:text-xl">
              Common Questions About Jobs and Hiring
            </h2>
          </div>

          <span className="rounded-full bg-brand-light px-2.5 py-1 text-xs font-semibold text-brand-primary sm:text-[13px]">
            {visibleItems.length} question{visibleItems.length === 1 ? "" : "s"}
          </span>
        </div>

        {groupedItems.length > 0 ? (
          <div className="space-y-5 sm:space-y-6">
            {groupedItems.map((group) => (
              <section key={group.category}>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-content-secondary sm:text-[13px]">
                  {group.category}
                </h2>

                <div className="space-y-2">
                  {group.items.map((item) => {
                    const expanded = openQuestion === item.question;
                    const answerId = `faq-answer-${FAQ_ITEMS.indexOf(item)}`;

                    return (
                      <article
                        key={item.question}
                        className={`overflow-hidden rounded-ui-card border bg-white shadow-ui-card transition-colors ${
                          expanded
                            ? "border-brand-primary/50 ring-1 ring-brand-light"
                            : "border-line-default hover:border-brand-primary/40"
                        }`}
                      >
                        <h3>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenQuestion(expanded ? null : item.question)
                            }
                            aria-expanded={expanded}
                            aria-controls={answerId}
                            className="group flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-brand-light/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary sm:px-4 sm:py-3"
                          >
                            <span className={`text-[13px] font-semibold leading-5 sm:text-sm ${expanded ? "text-brand-primary" : "text-brand-dark"}`}>
                              {item.question}
                            </span>

                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-light text-brand-primary transition-transform duration-200 ${
                                expanded ? "rotate-180" : ""
                              }`}
                            >
                              <ChevronDown size={16} />
                            </span>
                          </button>
                        </h3>

                        {expanded && (
                          <div
                            id={answerId}
                            role="region"
                            aria-label={item.question}
                            className="border-t border-line-default bg-surface-page/50 px-3 py-2.5 sm:px-4 sm:py-3"
                          >
                            <p className="text-xs leading-5 text-content-secondary sm:text-[13px] sm:leading-6">
                              {item.answer}
                            </p>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="rounded-ui-card border border-line-default bg-white px-4 py-8 text-center shadow-ui-card">
            <CircleHelp className="mx-auto text-brand-orange" size={30} />
            <h2 className="mt-3 text-base font-semibold text-brand-dark">
              No matching question
            </h2>
            <p className="mt-2 text-xs leading-5 text-content-secondary sm:text-[13px]">
              Try a different search word, such as OTP, job, application, or posting.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setOpenQuestion(FIRST_QUESTION);
              }}
              className="mt-4 rounded-ui-button bg-brand-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-hover sm:text-[13px]"
            >
              Show all questions
            </button>
          </div>
        )}

        <section className="mt-6 overflow-hidden rounded-ui-card bg-brand-dark p-4 text-white shadow-ui-card sm:mt-8 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-orange">
            Need more help?
          </p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-xs leading-5 text-brand-light sm:text-[13px]">
              Visit the One Day Job Help & Support page for more information about jobs, hiring and your account.
            </p>
            <Link
              to="/contact"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-ui-button bg-brand-orange px-4 py-2.5 text-xs font-semibold text-brand-dark transition hover:bg-brand-orange-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-[13px]"
            >
              Contact us
              <ArrowRight size={17} />
            </Link>
          </div>
        </section>
      </section>
    </main>
  );
}
