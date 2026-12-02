import { useEffect, useState } from "react";

import { Link } from "react-router";
import axios from "axios";

import {
  AlertCircle,
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Loader2,
  PlusCircle,
  RefreshCw,
  Users,
} from "lucide-react";

import api from "../../services/api";
import NumericValue from "../../components/common/NumericValue";

interface EmployerDashboardData {
  total_jobs: number;
  published_jobs: number;
  pending_jobs: number;
  total_applications: number;
  hired_applications: number;
}

interface DashboardResponse {
  success: boolean;
  message?: string;
  data: EmployerDashboardData;
}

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
      return "You do not have permission to view this dashboard.";
    }
  }

  return error instanceof Error
    ? error.message
    : "Unable to load your dashboard.";
}

export default function Dashboard() {
  const [dashboard, setDashboard] =
    useState<EmployerDashboardData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const loadDashboard = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.post<DashboardResponse>(
          "/dashboard/posting/",
          {},
          {
            signal: controller.signal,
          },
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
        if (!controller.signal.aborted) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadDashboard();

    return () => controller.abort();
  }, [retry]);

  const stats = dashboard
    ? [
        {
          label: "Total Jobs",
          value: dashboard.total_jobs,
          icon: BriefcaseBusiness,
          color: "bg-orange-50 text-orange-600",
        },
        {
          label: "Published Jobs",
          value: dashboard.published_jobs,
          icon: CheckCircle2,
          color: "bg-status-success-light text-status-success",
        },
        {
          label: "Pending Approval",
          value: dashboard.pending_jobs,
          icon: ClipboardList,
          color: "bg-status-warning-light text-status-warning",
        },
        {
          label: "Applications",
          value: dashboard.total_applications,
          icon: Users,
          color: "bg-status-shortlisted-light text-status-shortlisted",
        },
        {
          label: "Hired Applicants",
          value: dashboard.hired_applications,
          icon: CheckCircle2,
          color: "bg-status-success-light text-status-success",
        },
      ]
    : [];

  return (
    <section className="mx-auto w-full min-w-0 max-w-6xl space-y-3 pb-4 pt-0 sm:pb-6 sm:pt-1">
      {/* HEADER */}
      <section className="ui-employer-header !bg-orange-600 !bg-none sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-caption font-medium uppercase tracking-wide text-white/90">
              Job Posting Activity
            </p>

            <h1 className="text-page-title font-semibold leading-tight text-white">
              Manage your hiring
            </h1>

            <p className="mt-0.5 max-w-2xl text-body text-white/90">
              Post jobs, review applications, and hire the right people for
              your work.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/contractor/post-job"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-orange-800 transition hover:bg-orange-50 sm:text-sm"
            >
              <PlusCircle size={15} />
              Post a Job
            </Link>

            <Link
              to="/contractor/manage-jobs"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 sm:text-sm"
            >
              <BriefcaseBusiness size={15} />
              Manage Jobs
            </Link>

            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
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

      {loading ? (
        <div
          role="status"
          className="flex min-h-40 items-center justify-center gap-2.5 rounded-xl border border-line-default bg-white text-xs font-semibold text-content-secondary sm:text-sm"
        >
          <Loader2 size={19} className="animate-spin text-orange-600" />
          Loading your dashboard...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-status-danger/20 bg-status-danger-light p-3.5 text-status-danger"
        >
          <div className="flex items-start gap-3">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />

            <div className="min-w-0">
              <p className="text-xs font-semibold sm:text-sm">
                Dashboard could not be loaded
              </p>

              <p className="mt-1 text-xs [overflow-wrap:anywhere] sm:text-sm">
                {error}
              </p>

              <button
                type="button"
                onClick={() => setRetry((value) => value + 1)}
                className="mt-3 rounded-lg bg-status-danger px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-status-danger sm:text-sm"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* STATS: compact cards (icon on the left, number + label on the right).
              2 columns on mobile, 3 on tablets, 5 on wide screens.
              On 2 and 3 columns the last card spans 2 columns so the final row is full. */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
            {stats.map((stat, index) => {
              const Icon = stat.icon;
              const isLast = index === stats.length - 1;

              return (
                <article
                  key={stat.label}
                  className={`flex min-w-0 items-center gap-2 rounded-xl border border-line-default bg-white px-2.5 py-3 shadow-ui-card ${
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
                      className="notranslate ui-stat-value"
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

          <div className="grid min-w-0 gap-3 lg:grid-cols-[1.3fr_0.7fr]">
            <section className="min-w-0 rounded-xl border border-line-default bg-white p-3.5 shadow-ui-card sm:p-4">
              <h2 className="ui-section-title">
                Quick Actions
              </h2>

              <p className="mt-0.5 text-body text-content-muted">
                Manage your jobs and applicants from one place.
              </p>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Link
                  to="/contractor/post-job"
                  className="flex items-start gap-2.5 rounded-lg border border-orange-200 bg-orange-50 p-3 transition hover:bg-orange-50"
                >
                  <PlusCircle
                    size={18}
                    className="mt-0.5 shrink-0 text-orange-800"
                  />

                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-orange-800 sm:text-sm">
                      Post a Job
                    </p>

                    <p className="mt-0.5 text-xs text-orange-800">
                      Create a new job opportunity.
                    </p>
                  </div>
                </Link>

                <Link
                  to="/contractor/manage-jobs"
                  className="flex items-start gap-2.5 rounded-lg border border-orange-200 bg-orange-50 p-3 transition hover:border-orange-300"
                >
                  <BriefcaseBusiness
                    size={18}
                    className="mt-0.5 shrink-0 text-orange-600"
                  />

                  <div className="min-w-0">
                    <p className="text-body font-semibold text-orange-800">
                      Manage Jobs
                    </p>

                    <p className="mt-0.5 text-xs text-content-secondary">
                      View and manage posted jobs.
                    </p>
                  </div>
                </Link>

                <Link
                  to="/contractor/applicants"
                  className="flex items-start gap-2.5 rounded-lg border border-orange-200 bg-orange-50 p-3 transition hover:border-orange-300"
                >
                  <Users
                    size={18}
                    className="mt-0.5 shrink-0 text-orange-600"
                  />

                  <div className="min-w-0">
                    <p className="text-body font-semibold text-orange-800">
                      Applicants
                    </p>

                    <p className="mt-0.5 text-xs text-content-secondary">
                      Review employee applications.
                    </p>
                  </div>
                </Link>

                <Link
                  to="/contractor/applicants"
                  className="flex items-start gap-2.5 rounded-lg border border-orange-200 bg-orange-50 p-3 transition hover:border-orange-300"
                >
                  <CheckCircle2
                    size={18}
                    className="mt-0.5 shrink-0 text-orange-600"
                  />

                  <div className="min-w-0">
                    <p className="text-body font-semibold text-orange-800">
                      Hiring Progress
                    </p>

                    <p className="mt-0.5 text-xs text-content-secondary">
                      Track shortlisted and hired applicants.
                    </p>
                  </div>
                </Link>
              </div>
            </section>

            <Link
              to="/contractor/profile"
              className="group min-w-0 self-start rounded-xl border border-line-default bg-white p-3.5 shadow-ui-card transition hover:border-orange-300 sm:p-4"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600 transition group-hover:bg-orange-50">
                  <BriefcaseBusiness size={18} />
                </span>

                <div className="min-w-0">
                  <h2 className="ui-section-title">
                    My Profile
                  </h2>

                  <p className="mt-0.5 text-body text-content-muted">
                    Keep your details current so job seekers can trust your
                    posts.
                  </p>
                </div>
              </div>

              <span className="mt-3 flex items-center justify-between border-t border-surface-muted pt-2.5 text-xs font-semibold text-orange-800 sm:text-sm">
                Update profile
                <ArrowRight
                  size={15}
                  className="transition group-hover:translate-x-1"
                />
              </span>
            </Link>
          </div>
        </>
      )}
    </section>
  );
}