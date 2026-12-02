import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import axios from "axios";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import SEO from "../../components/common/SEO";
import subscriptionService, {
  type SubscriptionPackage,
} from "../../services/subscriptionService";

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; detail?: string }
      | undefined;

    return (
      data?.message ||
      data?.detail ||
      error.message ||
      "Unable to load plans right now."
    );
  }

  return error instanceof Error
    ? error.message
    : "Unable to load plans right now.";
}

function formatPrice(price: string | number): string {
  const amount = Number(price);

  if (!Number.isFinite(amount)) {
    return String(price);
  }

  if (amount === 0) {
    return "₹0";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatValidity(days: number): string {
  if (days % 365 === 0) {
    const years = days / 365;

    return `${years} ${years === 1 ? "year" : "years"}`;
  }

  if (days % 30 === 0) {
    const months = days / 30;

    return `${months} ${months === 1 ? "month" : "months"}`;
  }

  return `${days} ${days === 1 ? "day" : "days"}`;
}

function PlanCard({
  plan,
}: {
  plan: SubscriptionPackage;
}) {
  return (
    <article className="flex h-full flex-col rounded-ui-card border border-line-default bg-white p-5 shadow-ui-card transition duration-200 hover:-translate-y-1 hover:border-brand-primary/40 hover:shadow-lg sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-employer-light text-employer-primary">
          <BriefcaseBusiness size={20} />
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-2.5 py-1 text-[11px] font-semibold text-brand-primary">
          <Clock3 size={13} />
          {formatValidity(plan.validity_days)}
        </span>
      </div>

      <h3 className="mt-4 text-lg font-bold text-brand-dark sm:text-xl">
        {plan.package_name}
      </h3>

      {plan.description && (
        <p className="mt-2 min-h-11 text-[13px] leading-6 text-content-secondary sm:text-sm">
          {plan.description}
        </p>
      )}

      <div className="mt-5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-content-muted">
          Plan price
        </p>

        <p className="mt-1 text-2xl font-extrabold tracking-tight text-brand-dark sm:text-3xl">
          {formatPrice(plan.price)}
        </p>
      </div>

      <ul className="mt-5 flex-1 space-y-3 border-t border-line-default pt-4 text-[13px] text-content-secondary sm:text-sm">
        <li className="flex items-start gap-2.5">
          <CheckCircle2
            size={17}
            className="mt-0.5 shrink-0 text-employer-primary"
          />

          <span>
            {plan.max_job_posts === null
              ? "Unlimited job posts"
              : `${plan.max_job_posts} job ${
                  plan.max_job_posts === 1 ? "post" : "posts"
                }`}
          </span>
        </li>

        <li className="flex items-start gap-2.5">
          <CheckCircle2
            size={17}
            className="mt-0.5 shrink-0 text-employer-primary"
          />

          <span>
            Valid for {formatValidity(plan.validity_days)}
          </span>
        </li>
      </ul>

      <Link
        to="/contractor/subscriptions"
        className="mt-6 inline-flex items-center justify-center gap-2 rounded-ui-input bg-employer-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-employer-dark"
      >
        Choose plan
        <ArrowRight size={16} />
      </Link>
    </article>
  );
}

export default function Plans() {
  const [plans, setPlans] = useState<SubscriptionPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const availablePlans =
        await subscriptionService.getEmployerPackages();

      setPlans(
        availablePlans
          .filter((plan) => plan.is_active)
          .sort(
            (first, second) =>
              first.display_order - second.display_order,
          ),
      );
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  return (
    <main className="min-h-screen bg-surface-page text-content-primary">
      <SEO
        title="Job Posting Plans for Employers"
        description="Compare job posting plans for contractors and employers. Post jobs and connect with local workers in Pune, Satara and across Maharashtra."
        canonicalPath="/plans"
      />

      {/* Hero */}

      <section className="relative overflow-hidden bg-gradient-to-br from-brand-dark to-brand-primary px-4 py-7 text-white sm:px-6 sm:py-10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-brand-orange/15 blur-3xl" />

        <div className="relative mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-light">
            <BriefcaseBusiness
              size={15}
              className="text-brand-orange"
            />
            Plans &amp; Pricing
          </span>

          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-[32px] sm:leading-tight">
            Job Posting Plans{" "}
            <span className="text-brand-orange">
              for Employers
            </span>
          </h1>

          <p className="mx-auto mt-2 max-w-2xl text-[13px] leading-6 text-brand-light sm:text-sm">
            Compare job posting plans, choose the right option for your
            business, and connect with local workers across Maharashtra.
          </p>
        </div>
      </section>

      {/* Plan content */}

      <section className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-9">
        <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-employer-dark">
              For contractors and employers
            </p>

            <h2 className="mt-1 text-xl font-bold text-brand-dark sm:text-2xl">
              Compare Job Posting Plans
            </h2>
          </div>

          <p className="max-w-lg text-[13px] leading-6 text-content-secondary sm:text-sm">
            Compare posting limits, plan validity and current pricing to
            choose the plan that suits your hiring needs. Prices may change.
          </p>
        </div>

        {loading ? (
          <div
            className="rounded-ui-card border border-line-default bg-white p-8 text-center shadow-ui-card"
            role="status"
          >
            <RefreshCw
              size={20}
              className="mx-auto animate-spin text-brand-primary"
            />

            <p className="mt-3 text-sm font-semibold text-content-secondary">
              Loading current plans...
            </p>
          </div>
        ) : error ? (
          <div
            className="rounded-ui-card border border-status-danger/20 bg-white p-6 text-center shadow-ui-card"
            role="alert"
          >
            <p className="text-sm font-semibold text-status-danger">
              {error}
            </p>

            <button
              type="button"
              onClick={() => void loadPlans()}
              className="mt-4 inline-flex items-center gap-2 rounded-ui-input bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              <RefreshCw size={15} />
              Try again
            </button>
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-ui-card border border-dashed border-line-strong bg-white p-8 text-center shadow-ui-card">
            <BriefcaseBusiness
              size={25}
              className="mx-auto text-content-muted"
            />

            <p className="mt-3 font-bold text-brand-dark">
              No job-posting plans are available right now
            </p>

            <p className="mt-1 text-sm text-content-secondary">
              Please check back later for published plans.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} />
            ))}
          </div>
        )}

        <div className="mt-6 flex items-start gap-3 rounded-ui-card border border-brand-primary/15 bg-white p-4 shadow-ui-card sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-primary">
            <ShieldCheck size={20} />
          </span>

          <div className="min-w-0">
            <h2 className="text-sm font-bold text-brand-dark">
              Looking for a worker plan?
            </h2>

            <p className="mt-1 text-[13px] leading-6 text-content-secondary sm:text-sm">
              Worker subscription plans are not currently available. You can
              still browse jobs and manage applications using your account.
            </p>

            <Link
              to="/find-jobs"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary transition hover:text-brand-hover"
            >
              Find jobs
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}