
import { useState } from "react";

import { Link } from "react-router";
import SEO from "../../components/common/SEO";

import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Headphones,
  LockKeyhole,
  Search,
  ShieldCheck,
  UsersRound,
} from "lucide-react";

// ==========================================
// SUPPORT CATEGORIES
// ==========================================

const supportOptions = [
  {
    icon: LockKeyhole,
    title: "OTP Login Support",
    description:
      "Get assistance with Email OTP, Mobile OTP, verification errors, or account access.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Job Seeker Support",
    description:
      "Get help with your Employee profile, job applications, skills, and finding local daily wage work.",
  },
  {
    icon: UsersRound,
    title: "Employer Support",
    description:
      "Get help with employer registration, posting jobs, reviewing applicants and hiring local workers.",
  },
  {
    icon: ShieldCheck,
    title: "Account & Privacy",
    description:
      "Ask questions about account information, activity selection, or the protection of personal details.",
  },
];

// ==========================================
// FAQ DATA
// ==========================================

const faqs = [
  {
    question: "How do I log in to One Day Job?",
    answer:
      "Open Login from the Navbar, choose Email OTP or Mobile OTP, enter your email address or mobile number, and verify the received six-digit code. No password is required.",
  },
  {
    question: "Is my email address mandatory?",
    answer:
      "For OTP login, you can choose either an email address or a mobile number.",
  },
  {
    question: "Why am I not receiving Email OTP?",
    answer:
      "Check the entered email address, your inbox and spam folder, and try Resend OTP when appropriate. If delivery continues to fail, seek assistance from the support team.",
  },
  {
    question: "Why am I not receiving Mobile OTP?",
    answer:
      "Check your mobile number and network connection. If Mobile OTP is unavailable, use Email OTP where available.",
  },
  {
    question: "Can I find jobs and hire employees using one account?",
    answer:
      "The platform is designed to let you select Find Jobs, Hire Employees, or both after OTP authentication. Each activity may require a completed profile and applicable permissions.",
  },
  {
    question: "How can I apply for a job?",
    answer:
      "Visit Find Jobs, review a published vacancy, log in with OTP if necessary, complete your Employee profile, and submit an application.",
  },
  {
    question: "How can employers post jobs?",
    answer:
      "Enable Hire Employees in your profile, complete the required Employer details, and use the employer workspace to prepare job postings.",
  },
];

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function Contact() {
  const [openFaq, setOpenFaq] =
    useState<number | null>(0);

  const [faqSearch, setFaqSearch] = useState("");

  const visibleFaqs = faqs
    .map((faq, index) => ({ faq, index }))
    .filter(({ faq }) =>
      `${faq.question} ${faq.answer}`
        .toLowerCase()
        .includes(faqSearch.trim().toLowerCase())
    );

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="min-h-screen bg-white text-content-primary">
      <SEO
        title="Contact One Day Job - Help & Support"
        description="Find support for One Day Job, including OTP login, job applications, hiring local workers and account access in Maharashtra."
        canonicalPath="/contact"
      />


      {/* ==================================
          HERO
      ================================== */}

      <section className="relative overflow-hidden bg-brand-dark text-white">
        <div className="pointer-events-none absolute -right-20 top-0 h-80 w-80 rounded-full bg-brand-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 bottom-0 h-80 w-80 rounded-full bg-brand-orange/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 pb-8 pt-6 text-center sm:px-8 md:pb-12 md:pt-6">
          <div className="mx-auto max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-orange/20 bg-brand-orange/10 px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#FFB77C]">
              <Headphones size={15} />
              Contact One Day Job
            </span>

            <h1 className="mt-6 text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
              One Day Job
              <span className="block text-brand-orange">
                Help & Support
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
              Find One Day Job support for OTP login, daily wage jobs,
              hiring local workers and managing your account in Pune,
              Satara and across Maharashtra. Explore support topics
              and answers to common questions.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-4">
              <a
                href="#support-categories"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-7 py-3.5 text-sm font-semibold text-white hover:bg-brand-hover"
              >
                Explore Support
                <ArrowRight size={18} />
              </a>

              <a
                href="#contact-faq"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white hover:bg-white/20"
              >
                Browse FAQs
                <CircleHelp size={18} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================
          SUPPORT CATEGORIES
      ================================== */}

      <section id="support-categories" className="scroll-mt-24 bg-surface-page py-8 md:py-12">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mb-6 text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-employer-primary">
              How Can We Help?
            </span>

            <h2 className="mt-3 text-2xl font-semibold text-brand-dark sm:text-3xl">
              Job, Hiring and Account Support
            </h2>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-content-secondary">
              Find guidance for job applications, employer job postings, OTP login and account privacy.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {supportOptions.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="group rounded-2xl border border-line-default bg-white p-4 shadow-ui-card transition hover:-translate-y-1 hover:border-employer-primary/20 hover:shadow-lg"
                >
                  <div className="mb-5 inline-flex rounded-xl bg-brand-light p-4 text-brand-primary group-hover:bg-employer-light group-hover:text-brand-orange">
                    <Icon size={25} />
                  </div>

                  <h3 className="text-base font-semibold text-brand-dark">
                    {item.title}
                  </h3>

                  <p className="mt-3 text-sm leading-6 text-content-secondary">
                    {item.description}
                  </p>


                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SUPPORT INFORMATION */}
      <section className="bg-white py-8 md:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <aside className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-brand-light bg-surface-page p-4">
              <LockKeyhole
                size={28}
                className="text-brand-primary"
              />

              <h3 className="mt-5 text-base font-semibold text-brand-dark">
                OTP Login Assistance
              </h3>

              <p className="mt-3 text-sm leading-6 text-content-secondary">
                One Day Job supports passwordless
                login through Email OTP or Mobile OTP.
                You only need to choose one method.
              </p>

              <Link
                to="/login"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-3 text-sm font-semibold text-white hover:bg-brand-hover"
              >
                Login with OTP
                <ArrowRight size={17} />
              </Link>
            </div>

            <div className="rounded-2xl border border-line-default bg-white p-4 shadow-ui-card">
              <ShieldCheck
                size={28}
                className="text-status-success"
              />

              <h3 className="mt-5 text-base font-semibold text-brand-dark">
                Keep Your Account Secure
              </h3>

              <p className="mt-3 text-sm leading-6 text-content-secondary">
                Never share your OTP, access
                token, refresh token, or
                other authentication secrets
                with anyone.
              </p>

              <div className="mt-5 space-y-3">
                {[
                  "Use your own email or mobile number.",
                  "Verify OTP only within the login screen.",
                  "Check the destination before entering a verification code.",
                  "Contact support if you notice suspicious account activity.",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-3"
                  >
                    <CheckCircle2
                      size={17}
                      className="mt-0.5 shrink-0 text-status-success"
                    />

                    <p className="text-sm leading-6 text-content-secondary">
                      {item}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-line-default bg-white p-4">
              <CircleHelp
                size={27}
                className="text-brand-primary"
              />

              <h3 className="mt-4 text-base font-semibold text-brand-dark">
                Need More Information?
              </h3>

              <p className="mt-3 text-sm leading-6 text-content-secondary">
                Learn about creating an account,
                finding jobs, hiring employees,
                and switching activities.
              </p>

              <Link
                to="/how-it-works"
                className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-brand-primary hover:underline"
              >
                How It Works
                <ArrowRight size={17} />
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {/* ==================================
          FAQ SECTION
      ================================== */}

      <section
        id="contact-faq"
        className="scroll-mt-28 bg-surface-page py-8 md:py-12"
      >
        <div className="mx-auto max-w-4xl px-5 sm:px-8">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-employer-primary">
              Common Questions 
            </span>

            <h2 className="mt-3 text-2xl font-semibold text-brand-dark">
              Frequently Asked Questions
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-content-secondary">
              Search for answers about OTP login, job applications, hiring and account access.
            </p>
          </div>

          <label className="relative mt-7 block">
            <span className="sr-only">Search frequently asked questions</span>
            <Search
              size={19}
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-content-muted"
            />
            <input
              type="search"
              value={faqSearch}
              onChange={(event) => {
                setFaqSearch(event.target.value);
                setOpenFaq(null);
              }}
              placeholder="Search questions, like OTP or applications"
              className="w-full rounded-xl border border-line-default bg-white py-3.5 pl-11 pr-4 text-sm text-content-primary shadow-ui-card outline-none transition placeholder:text-content-muted focus:border-brand-primary focus:ring-4 focus:ring-brand-light"
            />
          </label>

          <div className="mt-6 space-y-3">
            {visibleFaqs.map(({ faq, index }) => {
              const expanded =
                openFaq === index;

              return (
                <div
                  key={faq.question}
                  className="overflow-hidden rounded-2xl border border-line-default bg-white"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenFaq(
                        expanded
                          ? null
                          : index
                      )
                    }
                    aria-expanded={expanded}
                    aria-controls={`contact-faq-${index}`}
                    className="flex w-full items-center justify-between gap-4 p-5 text-left"
                  >
                    <span className="text-sm font-bold text-brand-dark sm:text-base">
                      {faq.question}
                    </span>

                    <ChevronDown
                      size={19}
                      className={`shrink-0 text-brand-primary transition-transform ${
                        expanded
                          ? "rotate-180"
                          : ""
                      }`}
                    />
                  </button>

                  {expanded && (
                    <div
                      id={`contact-faq-${index}`}
                      className="border-t border-line-default px-5 py-4"
                    >
                      <p className="text-sm leading-6 text-content-secondary">
                        {faq.answer}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}

            {visibleFaqs.length === 0 && (
              <div className="rounded-2xl border border-line-default bg-white px-6 py-10 text-center">
                <CircleHelp className="mx-auto text-brand-orange" size={28} />
                <p className="mt-3 font-bold text-brand-dark">
                  No matching questions
                </p>
                <p className="mt-1 text-sm text-content-secondary">
                  Try another search or browse all questions.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFaqSearch("");
                    setOpenFaq(null);
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-bold text-white transition hover:bg-brand-hover"
                >
                  Clear search
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
