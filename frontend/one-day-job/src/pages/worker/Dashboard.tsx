import { useEffect, useState } from "react";
import { Link } from "react-router";
import axios from "axios";

import {
  AlertCircle,
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Search,
  Send,
  UserCheck,
} from "lucide-react";

import api from "../../services/api";
import NumericValue from "../../components/common/NumericValue";

// ==========================================
// TYPES
// ==========================================

interface ApplicationDashboardData {
  total_applications: number;
  applied_applications: number;
  shortlisted_applications: number;
  hired_applications: number;
  completed_applications: number;
}

interface DashboardResponse {
  success: boolean;
  message?: string;
  data: ApplicationDashboardData;
}

const initialDashboard: ApplicationDashboardData = {
  total_applications: 0,
  applied_applications: 0,
  shortlisted_applications: 0,
  hired_applications: 0,
  completed_applications: 0,
};

// Forces long unbroken strings to wrap instead of stretching the layout.
const WRAP = "[overflow-wrap:anywhere]";

// ==========================================
// HELPERS
// ==========================================

// Shows the real reason from the server instead of a generic
// "Request failed with status code 403".
function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;

    if (typeof data?.message === "string") {
      return data.message;
    }

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (error.response?.status === 401) {
      return "Your login session has expired. Please log in again.";
    }

    if (error.response?.status === 403) {
      return "Your account does not have access to the worker dashboard.";
    }

    if (!error.response) {
      return "Unable to connect to the server. Please try again.";
    }
  }

  return error instanceof Error
    ? error.message
    : "Unable to load your dashboard.";
}

function getErrorStatus(error: unknown): number | null {
  return axios.isAxiosError(error) ? (error.response?.status ?? null) : null;
}

// ==========================================
// PAGE
// ==========================================

export default function Dashboard() {
  const [dashboard, setDashboard] =
    useState<ApplicationDashboardData>(initialDashboard);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      setLoading(true);
      setError("");
      setErrorStatus(null);

      try {
        const response = await api.post<DashboardResponse>(
          "/dashboard/applications/",
          {},
          { signal: controller.signal },
        );

        if (!response.data.success) {
          throw new Error(
            response.data.message || "Unable to load your dashboard.",
          );
        }

        if (!controller.signal.aborted) {
          setDashboard(response.data.data);
        }
      } catch (err: unknown) {
        if (controller.signal.aborted) return;

        setError(getErrorMessage(err));
        setErrorStatus(getErrorStatus(err));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => controller.abort();
  }, [reload]);

  const stats = [
    {
      label: "Total applications",
      value: dashboard.total_applications,
      icon: ClipboardList,
      color: "bg-brand-light text-brand-primary",
    },
    {
      label: "Applied",
      value: dashboard.applied_applications,
      icon: Send,
      color: "bg-status-info-light text-status-info",
    },
    {
      label: "Shortlisted",
      value: dashboard.shortlisted_applications,
      icon: UserCheck,
      color: "bg-status-shortlisted-light text-status-shortlisted",
    },
    {
      label: "Hired",
      value: dashboard.hired_applications,
      icon: BriefcaseBusiness,
      color: "bg-status-success-light text-status-success",
    },
    {
      label: "Completed",
      value: dashboard.completed_applications,
      icon: CheckCircle2,
      color: "bg-status-success-light text-status-success",
    },
  ];

  // share of all applications in each stage, shown as a progress bar
  const total = dashboard.total_applications;

  const stages = [
    {
      label: "Applied",
      value: dashboard.applied_applications,
      bar: "bg-status-info",
    },
    {
      label: "Shortlisted",
      value: dashboard.shortlisted_applications,
      bar: "bg-status-shortlisted",
    },
    {
      label: "Hired",
      value: dashboard.hired_applications,
      bar: "bg-status-success",
    },
    {
      label: "Completed",
      value: dashboard.completed_applications,
      bar: "bg-status-success",
    },
  ];

  const percent = (value: number) =>
    total > 0 ? Math.round((value / total) * 100) : 0;

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-3 sm:space-y-4">
      {/* HEADER */}
      <section className="ui-worker-header">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 max-w-2xl">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/80">
              <BriefcaseBusiness size={13} />
              Worker dashboard
            </p>

            <h1 className="text-page-title font-semibold text-white">
              Find your next opportunity
            </h1>

            <p className="mt-0.5 text-body text-white/90">
              Search available jobs, apply quickly, and track every
              application from one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/find-jobs"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-brand-primary transition hover:bg-brand-light sm:text-sm"
            >
              <Search size={15} />
              Find jobs
            </Link>

            <Link
              to="/worker/applications"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-content-secondary transition hover:bg-surface-page sm:text-sm"
            >
              <ClipboardList size={15} />
              My applications
            </Link>

            <button
              type="button"
              onClick={() => setReload((previous) => previous + 1)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-content-secondary transition hover:bg-surface-page disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {/* LOADING */}
      {loading && (
        <div aria-busy="true" role="status" className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
            {[1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className={`flex animate-pulse items-center gap-2 rounded-ui-card border border-line-default bg-white px-3 py-3 ${
                  item === 5 ? "col-span-2 xl:col-span-1" : ""
                }`}
              >
                <div className="h-9 w-9 shrink-0 rounded-lg bg-surface-muted" />

                <div className="min-w-0 flex-1">
                  <div className="h-5 w-8 rounded bg-surface-muted" />
                  <div className="mt-2 h-3 w-16 rounded bg-surface-muted" />
                </div>
              </div>
            ))}
          </div>

          <span className="sr-only">Loading dashboard...</span>
        </div>
      )}

      {/* ERROR */}
      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-status-danger/20 bg-status-danger-light p-3.5 text-status-danger"
        >
          <div className="flex items-start gap-3">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />

            <div className="min-w-0">
              <h2 className="text-xs font-semibold sm:text-sm">
                Dashboard could not be loaded
              </h2>

              <p className={`mt-1 text-xs sm:text-sm ${WRAP}`}>{error}</p>

              {errorStatus === 403 && (
                <p className="mt-2 text-xs text-status-danger sm:text-sm">
                  Try logging out and back in. If it still happens, this
                  account may not be set up as a worker account yet.
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setReload((previous) => previous + 1)}
                  className="rounded-lg bg-status-danger px-3.5 py-2 text-xs font-semibold text-white hover:bg-status-danger/90 sm:text-sm"
                >
                  Try again
                </button>

                {errorStatus === 401 && (
                  <Link
                    to="/login"
                    className="rounded-lg border border-status-danger/30 bg-white px-3.5 py-2 text-xs font-semibold text-status-danger hover:bg-status-danger-light sm:text-sm"
                  >
                    Go to login
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTENT */}
      {!loading && !error && (
        <>
          <section className="min-w-0">
            <div className="mb-2.5">
              <h2 className="text-section-title font-semibold text-brand-dark">
                Your progress
              </h2>

              <p className="mt-0.5 text-xs text-content-muted sm:text-sm">
                A summary of every job you have applied for.
              </p>
            </div>

            {/* STATS: compact cards (icon left, number + label right).
                2 columns on mobile, 3 on tablets, 5 on wide screens.
                The last card spans 2 columns on mobile and tablet so the
                final row is always full. */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
              {stats.map((stat, index) => {
                const Icon = stat.icon;
                const isLast = index === stats.length - 1;

                return (
                  <article
                    key={stat.label}
                    className={`flex min-w-0 items-center gap-2 rounded-ui-card border border-line-default bg-white px-3 py-3 shadow-ui-card ${
                      isLast ? "col-span-2 xl:col-span-1" : ""
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${stat.color}`}
                    >
                      <Icon size={18} />
                    </span>

                    <div className="min-w-0">
                      <p
                        translate="no"
                        className="notranslate text-stat font-semibold leading-none text-brand-dark"
                      >
                        <NumericValue>{stat.value}</NumericValue>
                      </p>

                      <p className="mt-1 break-words text-xs font-semibold text-content-muted">
                        {stat.label}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <div className="grid min-w-0 gap-4 lg:grid-cols-[1.3fr_0.7fr]">
            {/* pipeline */}
            <section className="min-w-0 rounded-xl border border-line-default bg-white p-3.5 shadow-ui-card sm:p-5">
              <h2 className="text-section-title font-semibold text-brand-dark">
                Where your applications stand
              </h2>

              {total === 0 ? (
                <div className="mt-4 rounded-lg bg-brand-light p-5 text-center">
                  <p className="text-xs font-semibold text-brand-dark sm:text-sm">
                    You have not applied for any job yet
                  </p>

                  <p className="mt-1 text-xs text-brand-dark sm:text-sm">
                    Browse open jobs and apply in a few taps.
                  </p>

                  <Link
                    to="/find-jobs"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover sm:text-sm"
                  >
                    <Search size={15} />
                    Find jobs
                  </Link>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {stages.map((stage) => (
                    <li key={stage.label}>
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="font-semibold text-content-secondary">
                          {stage.label}
                        </span>

                        <span
                          translate="no"
                          className="notranslate shrink-0 text-content-muted"
                        >
                          <NumericValue>{stage.value}</NumericValue> of{" "}
                          <NumericValue>{total}</NumericValue>
                        </span>
                      </div>

                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${stage.bar}`}
                          style={{ width: `${percent(stage.value)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* quick links */}
            <section className="min-w-0 space-y-3">
              <Link
                to="/find-jobs"
                className="group flex items-start gap-3 rounded-xl border border-line-default bg-white p-3.5 shadow-ui-card transition hover:border-brand-primary/40 sm:p-4"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-primary text-white">
                  <Search size={17} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-brand-dark sm:text-sm">
                    Ready to apply?
                  </span>

                  <span className="mt-0.5 block text-xs text-content-muted">
                    Browse jobs by title, area and pay.
                  </span>
                </span>

                <ArrowRight
                  size={15}
                  className="mt-1 shrink-0 text-brand-primary transition group-hover:translate-x-0.5"
                />
              </Link>

              <Link
                to="/worker/applications"
                className="group flex items-start gap-3 rounded-xl border border-line-default bg-white p-3.5 shadow-ui-card transition hover:border-brand-primary/40 sm:p-4"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-primary">
                  <ClipboardList size={17} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-brand-dark sm:text-sm">
                    Track applications
                  </span>

                  <span className="mt-0.5 block text-xs text-content-muted">
                    See if you were shortlisted, hired or completed.
                  </span>
                </span>

                <ArrowRight
                  size={15}
                  className="mt-1 shrink-0 text-brand-primary transition group-hover:translate-x-0.5"
                />
              </Link>
            </section>
          </div>
        </>
      )}
    </div>
  );
}