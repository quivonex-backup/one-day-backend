
import { useState } from "react";
import { Link } from "react-router";
import SEO from "../../components/common/SEO";
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  Eye,
  HeartHandshake,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  UsersRound,
  Wallet,
  Zap,
} from "lucide-react";

// ==============================================
// PLATFORM FEATURES
// ==============================================
const features = [
  {
    icon: MapPin,
    title: "Location-Based Discovery",
    description:
      "Discover local jobs by location, preferred working area and distance.",
  },
  {
    icon: Search,
    title: "Skill-Based Matching",
    description:
      "Find jobs by skills and job categories, or post work requirements to attract suitable applicants.",
  },
  {
    icon: Clock3,
    title: "Flexible Work Opportunities",
    description:
      "Explore daily, short-term and flexible work opportunities that match your availability.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy-Focused Connections",
    description:
      "Designed with protected contact information and controlled access to personal details.",
  },
  {
    icon: Wallet,
    title: "Clear Work Expectations",
    description:
      "Help workers and employers communicate availability, requirements and expected wages.",
  },
  {
    icon: UsersRound,
    title: "Worker & Employer Network",
    description:
      "Bring workers and employers together through one organized digital platform.",
  },
];

// ==============================================
// HOW IT WORKS
// ==============================================
const steps = [
  {
    number: "01",
    icon: UsersRound,
    title: "Create Your Profile",
    description:
      "Join as a worker or employer and provide relevant profile details.",
  },
  {
    number: "02",
    icon: Search,
    title: "Discover Opportunities",
    description:
      "Browse local jobs or post a job and review applications based on skills and work requirements.",
  },
  {
    number: "03",
    icon: HeartHandshake,
    title: "Connect & Collaborate",
    description:
      "Connect with suitable people and discuss the work requirements.",
  },
];

// ==============================================
// WHY THE PLATFORM EXISTS
// ==============================================
const challenges = [
  {
    title: "Traditional Labour Markets",
    description:
      "Workers often travel to local labour points without knowing whether suitable work will be available.",
  },
  {
    title: "Unstructured Job Listings",
    description:
      "General classified platforms can make it difficult to find workers with the right skills, location and availability.",
  },
  {
    title: "Unwanted Contact",
    description:
      "Publicly shared contact details can result in unnecessary calls and privacy concerns.",
  },
];

// ==============================================
// ABOUT PAGE
// ==============================================
export default function About() {
  const [nextStep, setNextStep] = useState<"worker" | "employer">("worker");

  return (
    <div className="min-h-screen bg-white text-content-primary">
      <SEO
        title="About One Day Job - Local Daily Work Platform"
        description="One Day Job connects skilled workers and employers through local daily wage and flexible work opportunities in Pune, Satara and across Maharashtra."
        canonicalPath="/about"
      />


      {/* ==========================================
          HERO SECTION
      ========================================== */}
      <section className="relative overflow-hidden bg-brand-dark text-white">

        {/* Background decoration */}
        <div className="pointer-events-none absolute -right-32 top-0 h-[420px] w-[420px] rounded-full bg-brand-primary/15 blur-3xl" />

        <div className="pointer-events-none absolute -left-32 bottom-0 h-[320px] w-[320px] rounded-full bg-brand-orange/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 pt-8 pb-10 sm:px-8 md:pt-8 md:pb-14 lg:pb-16">

          <div className="mx-auto max-w-4xl text-center">

            {/* Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-orange/20 bg-brand-orange/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#FFB77C]">
              <Sparkles size={15} />
              About One Day Job
            </div>

            {/* Heading */}
            <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              One Day Job – Your Local
              <span className="mt-2 block text-[#FFB77C]">
                Daily Work Platform.
              </span>
            </h1>

            {/* Description */}
            <p className="mx-auto mt-7 max-w-2xl text-sm leading-7 text-line-strong sm:text-base">
              One Day Job connects skilled workers and employers through
              local, daily wage and flexible work opportunities in Pune,
              Satara and across Maharashtra. Our goal is to make finding
              work and hiring local workers simpler and more organized.
            </p>

            {/* Buttons */}
            <div className="mt-9 flex flex-col justify-center gap-4 sm:flex-row">

              <Link
                to="/find-jobs"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-dark/20 transition hover:-translate-y-0.5 hover:bg-brand-hover"
              >
                Explore Local Jobs
                <ArrowRight size={18} />
              </Link>

              <Link
                to="/contractor/post-job"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-employer-primary px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-employer-dark"
              >
                Post a Job
                <BriefcaseBusiness size={18} />
              </Link>

            </div>

          </div>

          {/* Highlight Cards */}
          <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">

            {[
              {
                icon: MapPin,
                title: "Local Opportunities",
                text: "Discover work closer to you",
              },
              {
                icon: BriefcaseBusiness,
                title: "Flexible Work",
                text: "Explore different work needs",
              },
              {
                icon: BadgeCheck,
                title: "Skill-Focused",
                text: "Connect through relevant skills",
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur-sm"
                >
                  <Icon
                    size={25}
                    className="mx-auto mb-3 text-[#FFB77C]"
                  />

                  <h3 className="text-sm font-bold">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-xs text-line-strong">
                    {item.text}
                  </p>
                </div>
              );
            })}

          </div>
        </div>
      </section>

      {/* ==========================================
          WHO WE ARE
      ========================================== */}
      <section className="bg-white py-10 md:py-16">

        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-5 sm:px-8 lg:grid-cols-2 lg:gap-12">

          {/* Left Content */}
          <div>

            <span className="mb-4 inline-block text-xs font-bold uppercase tracking-[0.18em] text-employer-primary">
              Who We Are
            </span>

            <h2 className="text-2xl font-bold leading-tight text-brand-dark sm:text-3xl">
              Making Daily Wage Work
              <span className="block text-brand-primary">
                Easier to Discover.
              </span>
            </h2>

            <p className="mt-6 text-sm leading-7 text-content-secondary sm:text-base">
              Finding reliable daily work or hiring suitable
              workers can be challenging when information is
              scattered across different sources.
            </p>

            <p className="mt-4 text-sm leading-7 text-content-secondary sm:text-base">
              One Day Job brings workers and employers
              into a structured platform where opportunities
              can be discovered using job categories, skills,
              location and availability.
            </p>

            <p className="mt-4 text-sm leading-7 text-content-secondary sm:text-base">
              Our focus is on creating practical connections
              between people who need work and those who
              need skilled, dependable workers.
            </p>

            <div className="mt-7 space-y-3">

              {[
                "Designed for workers and employers",
                "Focused on local and flexible work in Maharashtra",
                "Built around skills and work requirements",
              ].map((text) => (
                <div
                  key={text}
                  className="flex items-center gap-3"
                >
                  <CheckCircle2
                    size={19}
                    className="shrink-0 text-status-success"
                  />

                  <span className="text-sm font-medium text-content-secondary">
                    {text}
                  </span>
                </div>
              ))}

            </div>

          </div>

          {/* Right Visual */}
          <div className="relative">

            <div className="rounded-2xl bg-gradient-to-br from-brand-light to-surface-page p-4 sm:p-6">

              <div className="rounded-2xl border border-brand-light bg-white p-6 shadow-xl shadow-brand-dark/5">

                <div className="mb-6 flex items-center justify-between">

                  <div>
                    <p className="text-xs font-semibold text-brand-primary">
                      ONE DAY JOB
                    </p>

                    <h3 className="mt-1 text-xl font-bold text-brand-dark">
                      Work Connections
                    </h3>
                  </div>

                  <div className="rounded-xl bg-employer-light p-3 text-employer-primary">
                    <BriefcaseBusiness size={25} />
                  </div>

                </div>

                <div className="space-y-4">

                  <div className="flex items-center gap-4 rounded-xl bg-brand-light p-4">
                    <div className="rounded-lg bg-white p-3 text-brand-primary">
                      <UsersRound size={22} />
                    </div>

                    <div>
                      <p className="text-sm font-bold text-brand-dark">
                        Skilled Workers
                      </p>

                      <p className="mt-1 text-xs text-content-muted">
                        Profiles based on skills
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-employer-primary text-white">
                      <ArrowRight
                        size={20}
                        className="rotate-90"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-4 rounded-xl bg-employer-light p-4">
                    <div className="rounded-lg bg-white p-3 text-employer-primary">
                      <BriefcaseBusiness size={22} />
                    </div>

                    <div>
                      <p className="text-sm font-bold text-brand-dark">
                        Local Employers
                      </p>

                      <p className="mt-1 text-xs text-content-muted">
                        Opportunities and requirements
                      </p>
                    </div>
                  </div>

                </div>

                <div className="mt-6 rounded-xl bg-brand-dark px-4 py-3 text-center text-xs font-semibold text-white">
                  Connecting People with Opportunities
                </div>

              </div>

            </div>

          </div>

        </div>
      </section>

      {/* ==========================================
          OUR MISSION AND VISION
      ========================================== */}
      <section className="bg-surface-page py-10 md:py-16">

        <div className="mx-auto max-w-7xl px-5 sm:px-8">

          <div className="mb-8 text-center">

            <span className="text-xs font-bold uppercase tracking-[0.18em] text-employer-primary">
              Our Purpose
            </span>

            <h2 className="mt-3 text-2xl font-bold text-brand-dark sm:text-3xl">
              Our Mission & Vision
            </h2>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-content-secondary">
              Creating a more accessible, organized and
              opportunity-driven way to connect local talent
              with employers.
            </p>

          </div>

          <div className="grid gap-6 md:grid-cols-2">

            {/* Mission */}
            <div className="rounded-2xl border border-line-default bg-white p-5 shadow-ui-card transition hover:shadow-ui-hover sm:p-6">

              <div className="mb-6 inline-flex rounded-2xl bg-employer-light p-4 text-employer-primary">
                <Target size={30} />
              </div>

              <h3 className="text-xl font-bold text-brand-dark">
                Our Mission
              </h3>

              <p className="mt-4 text-sm leading-7 text-content-secondary">
                To simplify access to local work opportunities
                by helping workers discover suitable jobs and
                enabling employers to find people with relevant
                skills, availability and work preferences.
              </p>

            </div>

            {/* Vision */}
            <div className="rounded-2xl border border-line-default bg-white p-5 shadow-ui-card transition hover:shadow-ui-hover sm:p-6">

              <div className="mb-6 inline-flex rounded-2xl bg-brand-light p-4 text-brand-primary">
                <Eye size={30} />
              </div>

              <h3 className="text-xl font-bold text-brand-dark">
                Our Vision
              </h3>

              <p className="mt-4 text-sm leading-7 text-content-secondary">
                To build a platform where workers and employers
                can discover, communicate and collaborate more
                efficiently, helping local communities benefit
                from better access to employment opportunities.
              </p>

            </div>

          </div>

        </div>
      </section>

      {/* ==========================================
          WHY ONE DAY JOB EXISTS
      ========================================== */}
      <section className="bg-white py-10 md:py-16">

        <div className="mx-auto max-w-7xl px-5 sm:px-8">

          <div className="mx-auto mb-8 max-w-3xl text-center">

            <span className="text-xs font-bold uppercase tracking-[0.18em] text-employer-primary">
              The Problem We Address
            </span>

            <h2 className="mt-3 text-2xl font-bold text-brand-dark sm:text-3xl">
              Why One Day Job?
            </h2>

            <p className="mt-5 text-sm leading-7 text-content-secondary">
              Traditional ways of finding daily work and hiring
              workers can involve unnecessary travel, scattered
              information and difficulty identifying suitable
              candidates. One Day Job is designed to address
              these challenges.
            </p>

          </div>

          <div className="grid gap-6 md:grid-cols-3">

            {challenges.map((item, index) => (
              <div
                key={item.title}
                className="rounded-2xl border border-line-default bg-white p-4 transition hover:border-employer-primary/20 hover:shadow-ui-hover"
              >

                <span className="text-2xl font-bold text-employer-primary">
                  0{index + 1}
                </span>

                <h3 className="mt-5 text-base font-bold text-brand-dark">
                  {item.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-content-secondary">
                  {item.description}
                </p>

              </div>
            ))}

          </div>
        </div>
      </section>

      {/* ==========================================
          PLATFORM FEATURES
      ========================================== */}
      <section className="bg-surface-page py-10 md:py-16">

        <div className="mx-auto max-w-7xl px-5 sm:px-8">

          <div className="mx-auto mb-8 max-w-3xl text-center">

            <span className="text-xs font-bold uppercase tracking-[0.18em] text-employer-primary">
              What We Offer
            </span>

            <h2 className="mt-3 text-2xl font-bold text-brand-dark sm:text-3xl">
              Local Job Search and Hiring Features
            </h2>

            <p className="mt-4 text-sm leading-7 text-content-secondary">
              One Day Job is designed with practical tools
              to make job discovery and hiring more organized.
            </p>

          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">

            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <div
                  key={feature.title}
                  className="group rounded-2xl border border-line-default bg-white p-4 shadow-ui-card transition-all duration-300 hover:-translate-y-1 hover:border-employer-primary/20 hover:shadow-ui-hover"
                >

                  <div className="mb-6 inline-flex rounded-xl bg-brand-light p-3.5 text-brand-primary transition group-hover:bg-employer-light group-hover:text-[#FF812D]">
                    <Icon size={25} />
                  </div>

                  <h3 className="text-base font-bold text-brand-dark">
                    {feature.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-content-secondary">
                    {feature.description}
                  </p>

                </div>
              );
            })}

          </div>
        </div>
      </section>

      {/* ==========================================
          HOW IT WORKS
      ========================================== */}
      <section className="bg-white py-10 md:py-16">

        <div className="mx-auto max-w-7xl px-5 sm:px-8">

          <div className="mb-8 text-center">

            <span className="text-xs font-bold uppercase tracking-[0.18em] text-employer-primary">
              Simple Process 
            </span>

            <h2 className="mt-3 text-2xl font-bold text-brand-dark sm:text-3xl">
              How One Day Job Works
            </h2>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-content-secondary">
              A straightforward process for workers and
              employers to discover relevant opportunities.
            </p>

          </div>

          <div className="grid gap-6 md:grid-cols-3">

            {steps.map((step) => {
              const Icon = step.icon;

              return (
                <div
                  key={step.number}
                  className="relative rounded-2xl border border-line-default p-5 text-center transition hover:border-brand-primary/20 hover:shadow-ui-hover"
                >

                  <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-light text-brand-primary">
                    <Icon size={32} />
                  </div>

                  <span className="inline-block rounded-full bg-employer-light px-3 py-1 text-xs font-bold text-employer-primary">
                    STEP {step.number}
                  </span>

                  <h3 className="mt-5 text-base font-bold text-brand-dark">
                    {step.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-content-secondary">
                    {step.description}
                  </p>

                </div>
              );
            })}

          </div>

          <div className="mt-10 text-center">

            <Link
              to="/how-it-works"
              className="inline-flex items-center gap-2 text-sm font-bold text-brand-primary transition hover:text-employer-dark"
            >
              Learn More About How It Works
              <ArrowRight size={17} />
            </Link>

          </div>

        </div>
      </section>

      {/* ==========================================
          OUR VALUES
      ========================================== */}
      <section className="bg-surface-page py-10 md:py-16">

        <div className="mx-auto max-w-7xl px-5 sm:px-8">

          <div className="mx-auto max-w-3xl text-center">

            <span className="text-xs font-bold uppercase tracking-[0.18em] text-employer-primary">
              What Matters to Us
            </span>

            <h2 className="mt-3 text-2xl font-bold text-brand-dark sm:text-3xl">
              Built Around Real People
            </h2>

            <p className="mt-5 text-sm leading-7 text-content-secondary">
              Technology should make everyday work easier.
              One Day Job focuses on practical connections
              that respect workers, employers and their needs.
            </p>

          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">

            {[
              {
                icon: ShieldCheck,
                title: "Privacy",
                description:
                  "Respecting personal information and supporting controlled communication.",
              },
              {
                icon: HeartHandshake,
                title: "Opportunity",
                description:
                  "Helping people explore meaningful work and connect with potential employers.",
              },
              {
                icon: Zap,
                title: "Simplicity",
                description:
                  "Making job discovery and hiring straightforward and easy to understand.",
              },
            ].map((value) => {
              const Icon = value.icon;

              return (
                <div
                  key={value.title}
                  className="rounded-2xl bg-white p-4 text-center shadow-ui-card"
                >
                  <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-employer-light text-employer-primary">
                    <Icon size={25} />
                  </div>

                  <h3 className="text-base font-bold text-brand-dark">
                    {value.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-content-secondary">
                    {value.description}
                  </p>
                </div>
              );
            })}

          </div>

        </div>
      </section>

      {/* ==========================================
          FINAL CTA SECTION
      ========================================== */}
      <section className="relative overflow-hidden bg-brand-dark py-10 text-white md:py-14">

        <div className="pointer-events-none absolute -right-20 top-0 h-72 w-72 rounded-full bg-brand-primary/10 blur-3xl" />

        <div className="relative mx-auto max-w-4xl px-5 text-center sm:px-8">

          <div className="mb-5 inline-flex rounded-full bg-brand-orange/10 px-4 py-2 text-xs font-bold text-[#FFB77C]">
            Get Connected with Opportunities
          </div>

          <h2 className="text-2xl font-bold sm:text-3xl">
            Your Next Opportunity
            <span className="block text-[#FFB77C]">
              Could Start Here.
            </span>
          </h2>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-line-strong">
            Whether you're looking for work or searching
            for people to help get the job done,
            explore what One Day Job has to offer.
          </p>

          <div
            className="mx-auto mt-8 inline-flex max-w-full flex-wrap justify-center rounded-2xl border border-white/15 bg-white/10 p-1.5"
            role="group"
            aria-label="Choose what you want to do"
          >
            <button
              type="button"
              onClick={() => setNextStep("worker")}
              aria-pressed={nextStep === "worker"}
              className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${
                nextStep === "worker"
                  ? "bg-white text-brand-dark shadow-ui-card"
                  : "text-white hover:bg-white/10"
              }`}
            >
              I’m looking for work
            </button>
            <button
              type="button"
              onClick={() => setNextStep("employer")}
              aria-pressed={nextStep === "employer"}
              className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${
                nextStep === "employer"
                  ? "bg-white text-employer-primary shadow-ui-card"
                  : "text-white hover:bg-white/10"
              }`}
            >
              I’m hiring
            </button>
          </div>

          <div className="mt-5">
            <Link
              to={nextStep === "worker" ? "/find-jobs" : "/contractor/post-job"}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-7 py-3.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 ${
                nextStep === "worker"
                  ? "bg-brand-primary hover:bg-brand-hover"
                  : "bg-employer-primary hover:bg-employer-dark"
              }`}
            >
              {nextStep === "worker" ? "Explore Local Jobs" : "Post a Job"}
              <ArrowRight size={18} />
            </Link>
          </div>

        </div>

      </section>

    </div>
  );
}
