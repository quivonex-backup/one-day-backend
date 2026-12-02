import { useCallback, useEffect, useMemo, useState } from "react";

import { Link } from "react-router";

import {
  AlertCircle,
  BriefcaseBusiness,
  CalendarDays,
  ClipboardCheck,
  IndianRupee,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";

import myJobsService from "../../services/myJobsService";
import Pagination, { usePagination } from "../../components/common/Pagination";

import type { JobApplication } from "../../services/applicationsService";

type JobFilter = "ALL" | "HIRED" | "COMPLETED";

// Forces long unbroken strings to wrap instead of stretching the layout.
const WRAP = "[overflow-wrap:anywhere]";

// Shared table header style.
const TH_CLASS =
  "px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted";

// Text longer than this gets a "Read more" toggle on mobile cards.
const LONG_TEXT_LIMIT = 90;

function formatDate(value?: string): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatSalary(value?: string | number): string {
  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0) {
    return "Not specified";
  }

  return `₹${amount.toLocaleString("en-IN")}`;
}

// Application details now come from the applicant profile API, not from the
// cover letter. This keeps older records readable if they contain the legacy
// marker, while new records remain plain text.
function getCoverLetter(value?: string | null): string {
  const content = value?.trim() || "";
  const legacyMarker = "[ODJ_APPLICANT_DETAILS_V1]";
  const markerIndex = content.lastIndexOf(legacyMarker);

  return markerIndex >= 0 ? content.slice(0, markerIndex).trim() : content;
}

function statusClass(status: string): string {
  return status === "COMPLETED"
    ? "border-status-success/20 bg-status-success-light text-status-success"
    : "border-status-success/20 bg-status-success-light text-status-success";
}

function statusLabel(status: string): string {
  return status === "HIRED" ? "Currently Hired" : "Completed";
}

export default function MyJobs() {
  const [jobs, setJobs] = useState<JobApplication[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState("");
  const [filter, setFilter] = useState<JobFilter>("ALL");

  const [search, setSearch] = useState("");

  // Cards whose remark / cover letter are expanded (mobile view)
  const [expandedIds, setExpandedIds] = useState<number[]>([]);

  const toggleExpanded = (id: number) => {
    setExpandedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const loadJobs = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const records = await myJobsService.getAll();

      const hiredOrCompleted = records.filter(
        (application) =>
          application.status === "HIRED" || application.status === "COMPLETED",
      );

      setJobs(hiredOrCompleted);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to load your jobs.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const stats = useMemo(() => {
    return {
      total: jobs.length,
      hired: jobs.filter((job) => job.status === "HIRED").length,
      completed: jobs.filter((job) => job.status === "COMPLETED").length,
    };
  }, [jobs]);

  const statCards: { label: string; value: number }[] = [
    { label: "Total Jobs", value: stats.total },
    { label: "Currently Hired", value: stats.hired },
    { label: "Completed", value: stats.completed },
  ];

  const filteredJobs = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return jobs.filter((job) => {
      const matchesFilter = filter === "ALL" || job.status === filter;

      const matchesSearch =
        !keyword ||
        job.job_title?.toLowerCase().includes(keyword) ||
        getCoverLetter(job.cover_letter).toLowerCase().includes(keyword) ||
        job.employer_remark?.toLowerCase().includes(keyword);

      return matchesFilter && matchesSearch;
    });
  }, [jobs, filter, search]);

  const {
    page,
    setPage,
    resetPage,
    paginatedItems: paginatedJobs,
  } = usePagination(filteredJobs);

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-3 text-[13px]">
      {/* HEADER */}
      <section className="rounded-xl bg-linear-to-r from-brand-dark to-brand-primary px-3 py-3 text-white shadow-ui-card sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="rounded-xl bg-white/15 p-2">
              <BriefcaseBusiness size={20} />
            </span>

            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-light">
                Find Jobs Activity
              </p>

              <h1 className="text-base font-semibold sm:text-page-title">My Jobs</h1>

              <p className="mt-0.5 text-xs text-brand-light ">
                Jobs where you are hired or completed the work.
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => void loadJobs(true)}
              disabled={loading || refreshing}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60 "
            >
              <RefreshCw
                size={15}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <Link
              to="/worker/applications"
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-brand-primary transition hover:bg-brand-light "
            >
              My Applications
            </Link>
          </div>
        </div>
      </section>

      {/* ERROR */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-status-danger/20 bg-status-danger-light p-3 text-xs text-status-danger "
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span className={`min-w-0 ${WRAP}`}>{error}</span>
        </div>
      )}

      {/* STATISTICS */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-2.5">
        {statCards.map(({ label, value }) => (
          <div
            key={label}
            className="min-w-0 rounded-xl border border-line-default bg-white p-2.5 shadow-ui-card sm:p-3"
          >
            <p
              className={`text-[11px] font-medium text-content-muted ${WRAP}`}
            >
              {label}
            </p>

            <p className="mt-1.5 text-stat font-semibold tabular-nums text-brand-dark">
              {value}
            </p>
          </div>
        ))}
      </div>

      {/* SEARCH + FILTER */}
      <div className="grid gap-2.5 rounded-xl border border-line-default bg-white p-3 shadow-ui-card md:grid-cols-[1fr_200px]">
        <div className="relative min-w-0">
          <Search
            size={17}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-content-muted"
          />

          <input
            value={search}
            aria-label="Search jobs"
            onChange={(event) => {
              setSearch(event.target.value);
              resetPage();
            }}
            placeholder="Search your jobs..."
            className="min-h-10 w-full rounded-lg border border-line-default py-2 pl-10 pr-4 text-body outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-light "
          />
        </div>

        <select
          value={filter}
          aria-label="Filter jobs by status"
          onChange={(event) => {
            setFilter(event.target.value as JobFilter);
            resetPage();
          }}
          className="min-h-10 rounded-lg border border-line-default bg-white px-3 py-2 text-body outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-light "
        >
          <option value="ALL">All Jobs</option>
          <option value="HIRED">Currently Hired</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>

      {/* CONTENT */}
      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2.5 rounded-xl border border-line-default bg-white text-xs font-semibold text-content-secondary ">
          <Loader2 size={22} className="animate-spin text-brand-primary" />
          Loading your jobs...
        </div>
      ) : error && jobs.length === 0 ? null : filteredJobs.length === 0 ? (
        <div className="rounded-xl border border-line-default bg-white p-5 text-center shadow-ui-card">
          <ClipboardCheck size={40} className="mx-auto text-content-muted" />

          <h2 className="mt-3 text-[15px] font-semibold text-brand-dark">
            {jobs.length === 0 ? "No Hired Jobs Yet" : "No Matching Jobs"}
          </h2>

          <p className="mx-auto mt-2 max-w-md text-xs text-content-muted ">
            {jobs.length === 0
              ? "When a job owner hires you, that job will appear here."
              : "Try changing your search or filter."}
          </p>

          <Link
            to="/find-jobs"
            className="mt-5 inline-flex rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover "
          >
            Find More Jobs
          </Link>
        </div>
      ) : (
        <>
          {/* MOBILE / TABLET: stacked cards (no horizontal scrolling) */}
          <section className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 xl:hidden">
            {paginatedJobs.map((job) => {
              const coverLetter = getCoverLetter(job.cover_letter);
              const expanded = expandedIds.includes(job.id);
              const remark = job.employer_remark || "No remark available.";
              const letter = coverLetter || "No cover letter provided.";
              const hasLongText =
                remark.length > LONG_TEXT_LIMIT ||
                letter.length > LONG_TEXT_LIMIT;

              return (
                <article
                  key={job.id}
                  className="min-w-0 rounded-xl border border-line-default bg-white p-3 shadow-ui-card"
                >
                  {/* Title + status */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-status-success-light text-status-success">
                        <BriefcaseBusiness size={17} />
                      </span>

                      <h3
                        className={`min-w-0 pt-1 text-card-title font-semibold text-brand-dark ${WRAP}`}
                      >
                        {job.job_title || "Job title unavailable"}
                      </h3>
                    </div>

                    <span
                      className={`inline-flex shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusClass(
                        job.status,
                      )}`}
                    >
                      {statusLabel(job.status)}
                    </span>
                  </div>

                  {/* Applied on / salary */}
                  <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line-default pt-2.5 text-xs">
                    <div className="min-w-0">
                      <dt className="text-[11px] font-medium text-content-muted">
                        Applied On
                      </dt>
                      <dd className="mt-0.5 flex items-start gap-1.5 text-content-secondary">
                        <CalendarDays
                          size={14}
                          className="mt-0.5 shrink-0 text-brand-primary"
                        />
                        <span className="min-w-0">
                          {formatDate(job.applied_at)}
                        </span>
                      </dd>
                    </div>

                    <div className="min-w-0">
                      <dt className="text-[11px] font-medium text-content-muted">
                        Expected Salary
                      </dt>
                      <dd className="mt-0.5 flex items-center gap-1 font-semibold text-status-success">
                        <IndianRupee
                          size={14}
                          className="shrink-0 text-status-success"
                        />
                        {formatSalary(job.expected_salary).replace("₹", "")}
                      </dd>
                    </div>

                    {/* Employer remark */}
                    <div className="col-span-2 min-w-0">
                      <dt className="text-[11px] font-medium text-content-muted">
                        Employer Remark
                      </dt>
                      <dd
                        className={`mt-0.5 whitespace-pre-line text-content-secondary ${WRAP} ${
                          expanded ? "" : "line-clamp-3"
                        }`}
                      >
                        {remark}
                      </dd>
                    </div>

                    {/* Cover letter */}
                    <div className="col-span-2 min-w-0">
                      <dt className="text-[11px] font-medium text-content-muted">
                        Cover Letter
                      </dt>
                      <dd
                        className={`mt-0.5 whitespace-pre-line text-content-secondary ${WRAP} ${
                          expanded ? "" : "line-clamp-3"
                        }`}
                      >
                        {letter}
                      </dd>
                    </div>
                  </dl>

                  {hasLongText && (
                    <div className="mt-3 flex justify-end border-t border-line-default pt-3">
                      <button
                        type="button"
                        onClick={() => toggleExpanded(job.id)}
                        aria-expanded={expanded}
                        className="rounded-md border border-line-default bg-white px-3 py-1.5 text-xs font-semibold text-brand-primary transition hover:bg-brand-light"
                      >
                        {expanded ? "Show less" : "Read more"}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>

          {/* DESKTOP: table (wide screens only) */}
          <section className="hidden overflow-hidden rounded-xl border border-line-default bg-white shadow-ui-card xl:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead className="bg-surface-page">
                  <tr className="border-b border-line-default">
                    <th className={TH_CLASS}>Job</th>
                    <th className={TH_CLASS}>Applied On</th>
                    <th className={TH_CLASS}>Expected Salary</th>
                    <th className={TH_CLASS}>Status</th>
                    <th className={TH_CLASS}>Employer Remark</th>
                    <th className={TH_CLASS}>Cover Letter</th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedJobs.map((job) => {
                    const coverLetter = getCoverLetter(job.cover_letter);

                    return (
                      <tr
                        key={job.id}
                        className="border-b border-line-default align-top transition last:border-b-0 hover:bg-brand-light/40"
                      >
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-status-success-light text-status-success">
                              <BriefcaseBusiness size={17} />
                            </span>
                            <p
                              className={`max-w-[180px] text-card-title font-semibold text-brand-dark ${WRAP}`}
                            >
                              {job.job_title || "Job title unavailable"}
                            </p>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-content-secondary">
                          {formatDate(job.applied_at)}
                        </td>

                        <td className="whitespace-nowrap px-3 py-2.5 text-card-title font-semibold text-brand-dark">
                          <span className="inline-flex items-center gap-1">
                            <IndianRupee
                              size={14}
                              className="text-status-success"
                            />
                            {formatSalary(job.expected_salary).replace("₹", "")}
                          </span>
                        </td>

                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusClass(
                              job.status,
                            )}`}
                          >
                            {statusLabel(job.status)}
                          </span>
                        </td>

                        <td className="max-w-[210px] px-3 py-2.5 text-xs leading-5 text-content-secondary">
                          <p
                            className={`line-clamp-2 ${WRAP}`}
                            title={
                              job.employer_remark || "No remark available."
                            }
                          >
                            {job.employer_remark || "No remark available."}
                          </p>
                        </td>

                        <td className="max-w-[250px] px-3 py-2.5 text-xs leading-5 text-content-secondary">
                          <p
                            className={`line-clamp-2 ${WRAP}`}
                            title={coverLetter || "No cover letter provided."}
                          >
                            {coverLetter || "No cover letter provided."}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t border-line-default bg-surface-page px-4 py-2 text-xs text-content-muted">
              Showing {paginatedJobs.length} job(s) on this page
            </div>
          </section>
        </>
      )}

      {!loading && filteredJobs.length > 0 && (
        <Pagination
          page={page}
          totalItems={filteredJobs.length}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}