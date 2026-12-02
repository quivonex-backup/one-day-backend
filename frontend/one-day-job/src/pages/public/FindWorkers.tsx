import { Link } from "react-router";
import SEO from "../../components/common/SEO";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Search,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";

const hiringSteps = [
  {
    step: "01",
    title: "Post your job requirement",
    description:
      "Create a clear job post with role, location, skills, wages, and work details.",
    icon: BriefcaseBusiness,
  },
  {
    step: "02",
    title: "Review applicants",
    description:
      "Check interested applicants, their profiles, contact details, and job information.",
    icon: ClipboardList,
  },
  {
    step: "03",
    title: "Shortlist and hire workers",
    description:
      "Shortlist suitable workers and update their hiring status from your dashboard.",
    icon: CheckCircle2,
  },
];

export default function FindWorkers() {
  return (
    <main className="min-h-screen overflow-hidden bg-surface-page text-content-primary">
      <SEO
        title="Hire Local Workers in Maharashtra"
        description="Hire skilled plumbers, masons, electricians and helpers in Pune, Satara and across Maharashtra. Post a job and review worker applications."
        canonicalPath="/hire-workers"
      />

      {/* Hero */}

      <section className="relative isolate overflow-hidden bg-gradient-to-br from-brand-dark to-brand-primary px-4 py-7 text-white sm:px-6 sm:py-10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-brand-orange/15 blur-3xl" />

        <div className="relative mx-auto max-w-5xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-light sm:text-[11px]">
            <UsersRound size={14} className="text-brand-orange" />
            Local worker hiring centre
          </span>

          <h1 className="mx-auto mt-4 max-w-4xl text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
            Hire Workers on Daily Basis
            <span className="block text-brand-orange">
              in Maharashtra
            </span>
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-[13px] leading-6 text-brand-light sm:text-sm">
            Hire skilled plumbers, masons, electricians and helpers in Pune,
            Satara and across Maharashtra. Post a job, review applications and
            manage hiring from your One Day Job dashboard.
          </p>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/contractor/post-job"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-ui-input bg-employer-primary px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-employer-dark focus:outline-none focus:ring-4 focus:ring-orange-200/30"
            >
              <BriefcaseBusiness size={17} />
              Post a Job
              <ArrowRight size={16} />
            </Link>

            <Link
              to="/contractor/applicants"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-ui-input border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-white/20 focus:outline-none focus:ring-4 focus:ring-white/20"
            >
              <ClipboardList size={17} />
              Review Applicants
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
        {/* Current availability card */}

        <div className="relative overflow-hidden rounded-ui-card border border-line-default bg-white shadow-ui-card">
          <div className="absolute right-0 top-0 h-32 w-32 rounded-bl-[90px] bg-brand-light" />

          <div className="relative grid md:grid-cols-[200px_1fr]">
            <div className="flex min-h-44 items-center justify-center bg-brand-light p-6 text-brand-primary">
              <div className="relative">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-md">
                  <Search size={29} />
                </span>

                <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-status-success text-white shadow-sm">
                  <CheckCircle2 size={14} />
                </span>
              </div>
            </div>

            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-employer-light px-3 py-1 text-[11px] font-bold text-employer-dark">
                  <Sparkles size={13} />
                  Hiring made simple
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-[11px] font-bold text-brand-primary">
                  <ShieldCheck size={13} />
                  Manage from dashboard
                </span>
              </div>

              <h2 className="mt-4 text-xl font-bold tracking-tight text-brand-dark sm:text-2xl">
                Find skilled local workers through job applications
              </h2>

              <p className="mt-2.5 max-w-2xl text-sm leading-6 text-content-secondary">
                Direct worker search is not available currently. To hire local
                workers, post your job with the required skills, location and
                wages, then review applications from interested workers.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-ui-input border border-line-default bg-surface-muted p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-content-muted">
                    Recommended action
                  </p>

                  <p className="mt-1 text-sm font-bold text-brand-dark">
                    Create a detailed job post
                  </p>
                </div>

                <div className="rounded-ui-input border border-line-default bg-surface-muted p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-content-muted">
                    Next step
                  </p>

                  <p className="mt-1 text-sm font-bold text-brand-dark">
                    Shortlist suitable applicants
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/contractor/post-job"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-ui-input bg-employer-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-employer-dark focus:outline-none focus:ring-4 focus:ring-orange-100"
                >
                  <BriefcaseBusiness size={16} />
                  Post a Job Now
                  <ArrowRight size={15} />
                </Link>

                <Link
                  to="/contractor/applicants"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-ui-input border border-brand-primary/20 bg-white px-5 py-2.5 text-sm font-bold text-brand-primary transition hover:bg-brand-light focus:outline-none focus:ring-4 focus:ring-brand-light"
                >
                  <UsersRound size={16} />
                  Go to Applicants
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Hiring process */}

        <div className="mt-9">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-primary">
              Simple hiring process
            </span>

            <h2 className="mt-2 text-xl font-bold tracking-tight text-brand-dark sm:text-2xl">
              How to hire workers in three easy steps
            </h2>

            <p className="mt-2 text-sm leading-6 text-content-secondary">
              Create your job post, review applications, and choose the worker
              best suited for your requirement.
            </p>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {hiringSteps.map((item) => {
              const Icon = item.icon;

              return (
                <article
                  key={item.step}
                  className="group relative overflow-hidden rounded-ui-card border border-line-default bg-white p-5 shadow-ui-card transition hover:-translate-y-1 hover:border-brand-primary/25 hover:shadow-lg"
                >
                  <span className="absolute right-4 top-3 text-3xl font-bold text-brand-light">
                    {item.step}
                  </span>

                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-light text-brand-primary transition group-hover:bg-brand-primary group-hover:text-white">
                    <Icon size={20} />
                  </span>

                  <h3 className="mt-4 text-base font-bold text-brand-dark">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-content-secondary">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>

        {/* Bottom call to action */}

        <div className="relative mt-9 overflow-hidden rounded-ui-card bg-gradient-to-r from-brand-dark to-brand-primary px-5 py-7 text-center text-white shadow-ui-card sm:px-8">
          <div className="pointer-events-none absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -right-10 top-0 h-36 w-36 rounded-full bg-brand-orange/15" />

          <div className="relative">
            <h2 className="text-xl font-bold sm:text-2xl">
              Ready to hire local workers?
            </h2>

            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-brand-light">
              Post your daily wage or other job requirement and receive
              applications from interested workers.
            </p>

            <Link
              to="/contractor/post-job"
              className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-ui-input bg-employer-primary px-5 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-employer-dark focus:outline-none focus:ring-4 focus:ring-orange-200/30"
            >
              Post Your Requirement
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}