import { useState } from "react";
import { Link } from "react-router";
import SEO from "../../components/common/SEO";

import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Search,
  UserRound,
  UsersRound,
} from "lucide-react";

const journeys = {
  worker: [
    {
      number: "01",
      title: "Create your account",
      description:
        "Sign up with your email or mobile number and verify your account with an OTP.",
      icon: UserRound,
    },
    {
      number: "02",
      title: "Build your profile",
      description:
        "Add your location, skills, and work preferences so you can find relevant opportunities.",
      icon: FileText,
    },
    {
      number: "03",
      title: "Find daily wage jobs",
      description:
        "Browse local jobs, compare wages and location details, and apply for suitable work.",
      icon: Search,
    },
    {
      number: "04",
      title: "Track your job applications",
      description:
        "Check your application status and keep your work activity organized in your account.",
      icon: ClipboardCheck,
    },
  ],
  employer: [
    {
      number: "01",
      title: "Create your account",
      description:
        "Sign up with your email or mobile number and verify your account with an OTP.",
      icon: UserRound,
    },
    {
      number: "02",
      title: "Set up your employer profile",
      description:
        "Add the details workers need to understand your business and work requirements.",
      icon: FileText,
    },
    {
      number: "03",
      title: "Post a job",
      description:
        "Describe the role, location, and pay so suitable workers can review your opening.",
      icon: BriefcaseBusiness,
    },
    {
      number: "04",
      title: "Review applicants",
      description:
        "Manage applications from your dashboard and follow up with people who fit the work.",
      icon: ClipboardCheck,
    },
  ],
};

const options = [
  {
    title: "Find Daily Wage Work",
    description:
      "Browse available jobs, check salary and location details, apply, and track every application.",
    buttonLabel: "Find Jobs",
    link: "/find-jobs",
    icon: Search,
    accent: "blue",
  },
  {
    title: "Hire Local Workers",
    description:
      "Create a job post, receive applications, shortlist suitable candidates, hire, and complete work.",
    buttonLabel: "Post a Job",
    link: "/contractor/post-job",
    icon: UsersRound,
    accent: "orange",
  },
];

export default function HowItWorks() {
  const [audience, setAudience] =
    useState<keyof typeof journeys>("worker");
  const steps = journeys[audience];

  return (
    <main className="bg-surface-page text-content-primary">
      <SEO
        title="How One Day Job Works - Find Work or Hire Workers"
        description="Learn how to register, find daily wage jobs, post vacancies and hire local workers in Maharashtra. Sign in with email or mobile OTP."
        canonicalPath="/how-it-works"
      />
      {/* HERO */}
      <section className="relative overflow-hidden bg-brand-dark px-5 py-10 text-white sm:py-14">
        <div className="pointer-events-none absolute -right-24 -top-8 h-80 w-80 rounded-full bg-brand-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 bottom-0 h-72 w-72 rounded-full bg-brand-orange/10 blur-3xl" />
        <div className="relative mx-auto max-w-6xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-orange/20 bg-brand-orange/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#FFB77C]">
            <BriefcaseBusiness size={17} />
            How One Day Job Works
          </span>

          <h1 className="mx-auto mt-6 max-w-3xl text-3xl font-bold leading-tight sm:text-4xl">
            How to Find Daily Wage Work
            <span className="mt-2 block text-[#FFB77C]">
              or Hire Local Workers
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-200 sm:text-base">
            Find daily wage work or hire skilled workers in Pune, Satara and
            across Maharashtra. Register, apply for jobs or post vacancies
            and manage your activity with one account.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Create Account
              <ArrowRight size={17} />
            </Link>

            <Link
              to="/find-jobs"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
            >
              Browse Local Jobs
              <Search size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* STEPS */}
      <section className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <div className="text-center">
          <p className="text-sm font-bold uppercase tracking-wider text-employer-primary">
            Simple process
          </p>

          <h2 className="mt-3 text-2xl font-bold text-brand-dark">
            Your Work and Hiring Journey
          </h2>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-content-secondary sm:text-base">
            Choose whether to find daily wage jobs or hire local workers,
            and follow the steps below.
          </p>

          <div
            className="mx-auto mt-7 inline-flex max-w-full flex-wrap justify-center rounded-ui-card border border-line-default bg-white p-1.5 shadow-ui-card"
            role="group"
            aria-label="Choose your One Day Job journey"
          >
            <button
              type="button"
              onClick={() => setAudience("worker")}
              aria-pressed={audience === "worker"}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition sm:px-6 ${
                audience === "worker"
                  ? "bg-brand-primary text-white shadow-ui-card"
                  : "text-content-secondary hover:bg-surface-muted"
              }`}
            >
              <Search size={17} />
              I’m looking for work
            </button>
            <button
              type="button"
              onClick={() => setAudience("employer")}
              aria-pressed={audience === "employer"}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition sm:px-6 ${
                audience === "employer"
                  ? "bg-employer-primary text-white shadow-ui-card"
                  : "text-content-secondary hover:bg-surface-muted"
              }`}
            >
              <UsersRound size={17} />
              I’m hiring
            </button>
          </div>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => {
            const Icon = step.icon;

            return (
              <article
                key={step.number}
                className={`group relative rounded-ui-card border border-line-default bg-white p-4 shadow-ui-card transition hover:shadow-ui-hover ${audience === "employer" ? "hover:border-employer-primary/25" : "hover:border-brand-primary/25"}`}
              >
                <span className={`absolute right-5 top-5 text-2xl font-bold ${
                  audience === "employer"
                    ? "text-employer-primary/25"
                    : "text-brand-primary/25"
                }`}>
                  {step.number}
                </span>

                <span className={`flex h-12 w-12 items-center justify-center rounded-xl transition ${
                  audience === "employer"
                    ? "bg-employer-light text-employer-primary group-hover:bg-employer-light"
                    : "bg-brand-light text-brand-primary group-hover:bg-brand-light"
                }`}>
                  <Icon size={23} />
                </span>

                <h3 className="mt-5 text-base font-bold text-brand-dark">
                  {step.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-content-secondary">
                  {step.description}
                </p>
              </article>
            );
          })}
        </div>

        <div className="mt-8 text-center">
          <Link
          to={audience === "employer" ? "/contractor/post-job" : "/find-jobs"}
          className={`inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-ui-card transition hover:-translate-y-0.5 ${
            audience === "employer"
              ? "bg-employer-primary hover:bg-employer-dark"
              : "bg-brand-primary hover:bg-brand-hover"
          }`}
          >
          {audience === "employer" ? "Post a Job" : "Explore Local Jobs"}
          <ArrowRight size={17} />
          </Link>
        </div>
      </section>

      {/* TWO OPTIONS */}
      <section className="border-y border-line-default bg-white px-5 py-10 sm:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <p className="text-sm font-bold uppercase tracking-wider text-employer-primary">
              Choose what you need
            </p>

            <h2 className="mt-3 text-2xl font-bold text-brand-dark">
              Find Local Jobs or Hire Workers
            </h2>
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-2">
            {options.map((option) => {
              const Icon = option.icon;
              const isOrange = option.accent === "orange";

              return (
                <article
                  key={option.title}
                  className={`rounded-ui-card border p-5 sm:p-6 ${
                    isOrange
                      ? "border-employer-primary/15 bg-employer-light/40"
                      : "border-brand-primary/15 bg-brand-light/40"
                  }`}
                >
                  <span
                    className={`flex h-14 w-14 items-center justify-center rounded-ui-card ${
                      isOrange
                        ? "bg-employer-light text-employer-primary"
                        : "bg-brand-light text-brand-primary"
                    }`}
                  >
                    <Icon size={27} />
                  </span>

                  <h3 className="mt-6 text-2xl font-bold text-brand-dark">
                    {option.title}
                  </h3>

                  <p className="mt-3 max-w-md text-sm leading-7 text-content-secondary">
                    {option.description}
                  </p>

                  <Link
                    to={option.link}
                    className={`mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition ${
                      isOrange
                        ? "bg-employer-primary hover:bg-employer-dark"
                        : "bg-brand-primary hover:bg-brand-hover"
                    }`}
                  >
                    {option.buttonLabel}
                    <ArrowRight size={17} />
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* IMPORTANT INFORMATION */}
      <section className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <div className="rounded-ui-card border border-line-default bg-white p-5 shadow-ui-card sm:p-6">
          <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-sm font-bold text-employer-primary">
                Important information
              </p>

              <h2 className="mt-2 text-2xl font-bold text-brand-dark">
                Important Rules for Finding Work and Hiring
              </h2>

              <ul className="mt-5 space-y-3 text-sm leading-6 text-content-secondary">
                <li className="flex gap-3">
                  <CheckCircle2
                    size={19}
                    className="mt-0.5 shrink-0 text-brand-primary"
                  />
                  One account can be used for finding work and posting jobs.
                </li>

                <li className="flex gap-3">
                  <CheckCircle2
                    size={19}
                    className="mt-0.5 shrink-0 text-brand-primary"
                  />
                  You cannot apply for a job posted by your own account.
                </li>

                <li className="flex gap-3">
                  <CheckCircle2
                    size={19}
                    className="mt-0.5 shrink-0 text-brand-primary"
                  />
                  Applications can be reviewed after the work is completed.
                </li>
              </ul>
            </div>

            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Get Started
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}