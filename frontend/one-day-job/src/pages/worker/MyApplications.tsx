import { useEffect, useMemo, useState } from "react";

import axios from "axios";

import {
AlertCircle,
BriefcaseBusiness,
CheckCircle2,
Eye,
FileText,
Loader2,
RefreshCw,
X,
XCircle,
} from "lucide-react";

import api from "../../services/api";
import applicationsService, {
  canCancelApplication,
  formatExpectedSalary,
  validateCancellationReason,
  type ApplicationStatus,
  type ExpectedSalaryType,
} from "../../services/applicationsService";
import Pagination, { usePagination } from "../../components/common/Pagination";
import NumericValue from "../../components/common/NumericValue";

// ==========================================
// TYPES
// ==========================================

interface JobApplication {
id: number;
job: number;
job_title?: string;
applicant: number | null;

cover_letter: string;
expected_salary: string | number;
expected_salary_type?: ExpectedSalaryType;
cancellation_reason?: string;
no_show_reason?: string;

status: ApplicationStatus;
employer_remark: string;

applied_at: string;
updated_at: string;
is_active: boolean;
}

interface ApplicationsResponse {
success: boolean;
message?: string;
count: number;
data: JobApplication[];
}

type FilterStatus = "ALL" | ApplicationStatus;

// ==========================================
// HELPERS
// ==========================================

// Hide legacy applicant metadata without changing the stored cover letter.
function getCleanCoverLetter(value?: string | null): string {
  const content = value?.trim() || "";
  const markerIndex = content.indexOf("[ODJ_APPLICANT_DETAILS_V1]");
  const coverLetter = markerIndex >= 0
    ? content.slice(0, markerIndex).trim()
    : content;

  return coverLetter || "No cover letter provided.";
}

function formatDate(value: string): string {
const date = new Date(value);

if (Number.isNaN(date.getTime())) {
return "Date not available";
}

return date.toLocaleDateString("en-IN", {
day: "numeric",
month: "short",
year: "numeric",
});
}

function getStatusLabel(status: ApplicationStatus): string {
  if (status === "NO_SHOW") {
    return "Did Not Attend";
  }

  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStatusStyle(status: ApplicationStatus): string {
const styles: Record<ApplicationStatus, string> = {
APPLIED: "border-brand-primary/20 bg-brand-light text-brand-primary",

SHORTLISTED: "border-status-shortlisted/20 bg-status-shortlisted-light text-status-shortlisted",

REJECTED: "border-status-danger/20 bg-status-danger-light text-status-danger",

HIRED: "border-status-success/20 bg-status-success-light text-status-success",

CANCELLED: "border-line-default bg-surface-muted text-content-secondary",

COMPLETED: "border-status-success/20 bg-status-success-light text-status-success",
NO_SHOW: "border-status-danger/20 bg-status-danger-light text-status-danger",

};

return styles[status];
}

function getErrorMessage(error: unknown): string {
if (axios.isAxiosError(error)) {
const response = error.response?.data as
| {
message?: string;
detail?: string;
}
| undefined;

return (
  response?.message ||
  response?.detail ||
  (error.code === "ERR_NETWORK"
    ? "Unable to connect to the server."
    : "Unable to load applications.")
);

}

return error instanceof Error
? error.message
: "Unable to load applications.";
}

// ==========================================
// PAGE
// ==========================================

export default function MyApplications() {
const [applications, setApplications] = useState<JobApplication[]>([]);

const [loading, setLoading] = useState(true);
const [refreshing, setRefreshing] = useState(false);
const [cancellingId, setCancellingId] = useState<number | null>(null);
const [cancelTarget, setCancelTarget] = useState<JobApplication | null>(null);
const [cancelReason, setCancelReason] = useState("");
const [cancelError, setCancelError] = useState("");
const [viewingApplication, setViewingApplication] =
useState<JobApplication | null>(null);

const [error, setError] = useState("");
const [successMessage, setSuccessMessage] = useState("");

const [filter, setFilter] = useState<FilterStatus>("ALL");

// ========================================
// LOAD APPLICATIONS
// Backend API: POST /applications/my-applications/
// ========================================

const loadApplications = async (showRefresh = false): Promise<void> => {
if (showRefresh) {
setRefreshing(true);
} else {
setLoading(true);
}

setError("");

try {
  const response = await api.post<ApplicationsResponse>(
    "/applications/my-applications/",
    {},
  );

  if (!response.data.success || !Array.isArray(response.data.data)) {
    throw new Error(
      response.data.message || "Unable to load applications.",
    );
  }

  setApplications(response.data.data);
  setViewingApplication((previous) => previous ? response.data.data.find((item) => item.id === previous.id) ?? null : null);
} catch (err: unknown) {
  setError(getErrorMessage(err));
} finally {
  setLoading(false);
  setRefreshing(false);
}

};

useEffect(() => {
void loadApplications();
}, []);

// ========================================
// CANCEL APPLICATION
// Backend API: POST /applications/cancel/:id/
// Applied and shortlisted applications can be cancelled.
// A shortlisted application requires a reason of at least 5 characters.
// ========================================

const openCancellation = (application: JobApplication): void => {
  if (!canCancelApplication(application.status) || cancellingId !== null) return;
  setCancelTarget(application);
  setCancelReason("");
  setCancelError("");
};

const cancelApplication = async (): Promise<void> => {
  if (!cancelTarget || cancellingId !== null) return;
  const application = cancelTarget;
  const reason = cancelReason.trim();
  const validationError = validateCancellationReason(reason, application.status);
  if (validationError) {
    setCancelError(validationError);
    return;
  }
  setCancellingId(application.id);
  setCancelError("");
  setSuccessMessage("");
  try {
    const message = await applicationsService.cancelApplication(application.id, reason, application.status);
    const updated: JobApplication = { ...application, status: "CANCELLED", cancellation_reason: reason };
    setApplications((previous) => previous.map((item) => item.id === application.id ? { ...item, status: updated.status, cancellation_reason: reason } : item));
    setViewingApplication((previous) => previous?.id === application.id ? { ...previous, status: updated.status, cancellation_reason: reason } : previous);
    setCancelTarget(null);
    setCancelReason("");
    setSuccessMessage(message);
  } catch (err: unknown) {
    setCancelError(getErrorMessage(err));
  } finally {
    setCancellingId(null);
  }
};

useEffect(() => {
  if (!cancelTarget && !viewingApplication) return;
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    if (cancelTarget) {
      if (cancellingId === null) setCancelTarget(null);
    } else setViewingApplication(null);
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}, [cancelTarget, viewingApplication, cancellingId]);

// ========================================
// FILTERS
// ========================================

const filteredApplications = useMemo(() => {
if (filter === "ALL") {
return applications;
}

return applications.filter((application) => application.status === filter);

}, [applications, filter]);

const {
page,
setPage,
resetPage,
paginatedItems: paginatedApplications,
} = usePagination(filteredApplications);

const counts = useMemo(
() => ({
all: applications.length,
applied: applications.filter((item) => item.status === "APPLIED").length,
shortlisted: applications.filter((item) => item.status === "SHORTLISTED")
.length,
hired: applications.filter((item) => item.status === "HIRED").length,
}),
[applications],
);

// ========================================
// UI
// ========================================

return (
<div className="mx-auto w-full min-w-0 max-w-6xl space-y-3 text-[13px]">
{/* HEADER */}
<section className="rounded-xl bg-linear-to-br from-brand-dark to-brand-primary px-3 py-2.5 text-white shadow-ui-card sm:px-5">
<div className="flex flex-wrap items-center justify-between gap-3">
<div className="flex min-w-0 items-center gap-3">
<span className="rounded-xl bg-white/15 p-2">
<FileText size={20} />
</span>

        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-light">
            Find Jobs Activity
          </p>

          <h1 className="text-page-title font-semibold">
            My Applications
          </h1>

          <p className="mt-0.5 max-w-xl text-xs text-brand-light sm:text-[13px]">
            Track every job application and check its latest status.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void loadApplications(true)}
        disabled={refreshing || loading || cancellingId !== null || cancelTarget !== null}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60 sm:text-[13px]"
      >
        <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
        Refresh
      </button>
    </div>
  </section>

  {error && (
    <section
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-status-danger/20 bg-status-danger-light p-3.5 text-xs text-status-danger sm:text-[13px]"
    >
      <AlertCircle size={18} className="mt-0.5 shrink-0" />

      <div className="min-w-0">
        <p className="font-semibold">Applications could not be loaded</p>

        <p className="mt-1 [overflow-wrap:anywhere]">{error}</p>

        <button
          type="button"
          onClick={() => void loadApplications()}
          className="mt-2 font-semibold underline"
        >
          Try Again
        </button>
      </div>
    </section>
  )}

  {successMessage && (
    <section className="flex items-start gap-3 rounded-xl border border-status-success/20 bg-status-success-light p-3.5 text-xs text-status-success sm:text-[13px]">
      <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {successMessage}
      </span>
    </section>
  )}

  {/* STATISTICS: 2 x 2 on mobile, 4 in a row on large screens */}
  <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    <div className="min-w-0 rounded-xl border border-line-default bg-white p-3 shadow-ui-card sm:p-3">
      <p className="text-xs font-semibold text-content-muted">
        Total Applications
      </p>
      <p className="mt-1 text-stat font-semibold text-brand-dark">
        <NumericValue>{counts.all}</NumericValue>
      </p>
      <p className="mt-1 hidden text-xs text-content-muted sm:block">
        Across all statuses
      </p>
    </div>

    <div className="min-w-0 rounded-xl border border-brand-primary/20 bg-brand-light p-3 sm:p-3">
      <p className="text-xs font-semibold text-brand-primary">Applied</p>
      <p className="mt-1 text-stat font-semibold text-brand-dark">
        <NumericValue>{counts.applied}</NumericValue>
      </p>
      <p className="mt-1 hidden text-xs text-brand-primary sm:block">
        Currently in Applied status
      </p>
    </div>

    <div className="min-w-0 rounded-xl border border-status-shortlisted/20 bg-status-shortlisted-light p-3 sm:p-3">
      <p className="text-xs font-semibold text-status-shortlisted">Shortlisted</p>
      <p className="mt-1 text-stat font-semibold text-status-shortlisted">
        <NumericValue>{counts.shortlisted}</NumericValue>
      </p>
    </div>

    <div className="min-w-0 rounded-xl border border-status-success/20 bg-status-success-light p-3 sm:p-3">
      <p className="text-xs font-semibold text-status-success">Hired</p>
      <p className="mt-1 text-stat font-semibold text-status-success">
        <NumericValue>{counts.hired}</NumericValue>
      </p>
    </div>
  </section>

  {/* FILTERS */}
  <section className="flex min-w-0 max-w-full gap-2 overflow-x-auto pb-1">
    {(
      [
        ["ALL", "All"],
        ["APPLIED", "Applied"],
        ["SHORTLISTED", "Shortlisted"],
        ["HIRED", "Hired"],
        ["REJECTED", "Rejected"],
        ["CANCELLED", "Cancelled"],
        ["COMPLETED", "Completed"],
        ["NO_SHOW", "Did Not Attend"],
      ] as [FilterStatus, string][]
    ).map(([value, label]) => (
      <button
        key={value}
        type="button"
        aria-pressed={filter === value}
        onClick={() => {
          setFilter(value);
          resetPage();
        }}
        className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-[13px] ${
          filter === value
            ? "bg-brand-primary text-white"
            : "border border-line-default bg-white text-content-secondary hover:bg-brand-light hover:text-brand-primary"
        }`}
      >
        {label}
      </button>
    ))}
  </section>

  {loading ? (
    <section className="flex min-h-48 items-center justify-center rounded-xl border border-line-default bg-white">
      <div className="flex items-center gap-3 text-xs font-semibold text-content-secondary sm:text-[13px]">
        <Loader2 size={19} className="animate-spin" />
        Loading your applications...
      </div>
    </section>
  ) : error && filteredApplications.length === 0 ? null : filteredApplications.length === 0 ? (
    <section className="rounded-xl border border-line-default bg-white p-4 text-center shadow-ui-card">
      <BriefcaseBusiness size={36} className="mx-auto text-content-muted" />

      <h2 className="mt-3 text-[15px] font-semibold text-brand-dark">
        No applications found
      </h2>

      <p className="mx-auto mt-2 max-w-md text-xs text-content-muted sm:text-[13px]">
        {filter === "ALL"
          ? "You have not applied to any jobs yet."
          : `You have no ${getStatusLabel(
              filter,
            ).toLowerCase()} applications.`}
      </p>
    </section>
  ) : (
    <>
    <section className="grid gap-2.5 md:hidden" aria-label="Your applications">
      {paginatedApplications.map((application) => (
        <article key={application.id} className="min-w-0 rounded-xl border border-line-default bg-white p-3 shadow-ui-card">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 break-words text-[13px] font-semibold text-brand-dark">{application.job_title || "Job title unavailable"}</h2>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getStatusStyle(application.status)}`}>{getStatusLabel(application.status)}</span>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <div className="min-w-0"><dt className="text-content-muted">Applied on</dt><dd className="mt-0.5 text-content-secondary">{formatDate(application.applied_at)}</dd></div>
            <div className="min-w-0"><dt className="text-content-muted">Expected salary</dt><dd className="mt-0.5 break-words font-semibold text-status-success">{formatExpectedSalary(application.expected_salary, application.expected_salary_type)}</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-line-default pt-2">
            {canCancelApplication(application.status) && (
              <button type="button" onClick={() => openCancellation(application)} disabled={cancellingId !== null || refreshing || loading} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-status-danger/20 px-3 text-xs font-semibold text-status-danger hover:bg-status-danger-light disabled:opacity-60">
                {cancellingId === application.id ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} />} Cancel
              </button>
            )}
            <button type="button" onClick={() => setViewingApplication(application)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand-primary px-3 text-xs font-semibold text-white hover:bg-brand-hover"><Eye size={14} /> Details</button>
          </div>
        </article>
      ))}
    </section>
    <section className="hidden min-w-0 overflow-hidden rounded-xl border border-line-default bg-white shadow-ui-card md:block">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line-default bg-surface-page">
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                Job
              </th>
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                Applied On
              </th>
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                Expected Salary
              </th>
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                Status
              </th>
              <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {paginatedApplications.map((application) => (
              <tr
                key={application.id}
                className="border-b border-line-default last:border-b-0 hover:bg-brand-light/40"
              >
                <td className="px-3 py-2.5">
                  <div className="flex min-w-[180px] items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-primary">
                      <BriefcaseBusiness size={16} />
                    </span>

                    <p className="max-w-[240px] text-xs font-semibold leading-5 text-brand-dark [overflow-wrap:anywhere] sm:text-[13px]">
                      {application.job_title || "Job title unavailable"}
                    </p>
                  </div>
                </td>

                <td className="whitespace-nowrap px-3 py-2.5 text-xs text-content-secondary sm:text-[13px]">
                  {formatDate(application.applied_at)}
                </td>

                <td className="whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-status-success sm:text-[13px]">
                  {formatExpectedSalary(application.expected_salary, application.expected_salary_type)}
                </td>

                <td className="px-3 py-2.5">
                  <span
                    className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getStatusStyle(
                      application.status,
                    )}`}
                  >
                    {getStatusLabel(application.status)}
                  </span>
                </td>

                <td className="px-3 py-2.5">
                  <div className="flex items-center justify-end gap-2">
                    {canCancelApplication(application.status) && (
                      <button
                        type="button"
                        onClick={() => openCancellation(application)}
                        disabled={cancellingId !== null || refreshing || loading}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-status-danger/20 bg-white px-2.5 py-1.5 text-xs font-semibold text-status-danger hover:bg-status-danger-light disabled:opacity-60"
                      >
                        {cancellingId === application.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <XCircle size={14} />
                        )}
                        Cancel
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setViewingApplication(application)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
                    >
                      <Eye size={14} />
                      Details
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

    </section>
    </>
  )}

  {!loading && filteredApplications.length > 0 && (
    <Pagination
      page={page}
      totalItems={filteredApplications.length}
      onPageChange={setPage}
    />
  )}

  {viewingApplication &&
    (() => {
      const coverLetter =
        getCleanCoverLetter(viewingApplication.cover_letter);
      const applicationStages = [
        { status: "APPLIED" as const, label: "Applied" },
        { status: "SHORTLISTED" as const, label: "Shortlisted" },
        { status: "HIRED" as const, label: "Hired" },
        { status: "COMPLETED" as const, label: "Completed" },
      ];
      const currentStageIndex = applicationStages.findIndex(
        (stage) => stage.status === viewingApplication.status,
      );
      const isTerminalStatus =
        viewingApplication.status === "REJECTED" ||
        viewingApplication.status === "CANCELLED" ||
        viewingApplication.status === "NO_SHOW";

      return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-dark/60 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setViewingApplication(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="application-details-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-4 shadow-2xl sm:p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="application-details-title"
                  className="text-base font-semibold text-brand-dark [overflow-wrap:anywhere] sm:text-[15px]"
                >
                  {viewingApplication.job_title || "Application details"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingApplication(null)}
                aria-label="Close application details"
                className="rounded-xl p-2 text-content-muted transition hover:bg-surface-muted hover:text-brand-dark"
              >
                <X size={20} />
              </button>
            </div>

            <section
              aria-label="Application progress"
              className="mt-4 rounded-xl border border-line-default bg-surface-page p-4 sm:p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-brand-dark">
                    Application progress
                  </h3>
                  <p className="mt-1 text-xs text-content-muted">
                    Follow the status updates for this application.
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${getStatusStyle(
                    viewingApplication.status,
                  )}`}
                >
                  {getStatusLabel(viewingApplication.status)}
                </span>
              </div>

              <ol className="relative mt-3 grid gap-3 sm:grid-cols-4 sm:gap-2 sm:before:absolute sm:before:left-[12.5%] sm:before:right-[12.5%] sm:before:top-4 sm:before:h-[2px] sm:before:bg-line-strong">
                {applicationStages.map((stage, index) => {
                  const complete =
                    (isTerminalStatus && (index === 0 || (viewingApplication.status === "NO_SHOW" && index <= 2))) ||
                    (!isTerminalStatus &&
                      (index < currentStageIndex ||
                        (viewingApplication.status === "COMPLETED" &&
                          index === currentStageIndex)));
                  const current =
                    !isTerminalStatus && index === currentStageIndex;
                  const pending =
                    (isTerminalStatus && index > (viewingApplication.status === "NO_SHOW" ? 2 : 0)) ||
                    (!isTerminalStatus && index > currentStageIndex);

                  return (
                    <li
                      key={stage.status}
                      aria-current={current ? "step" : undefined}
                      className="relative z-10 flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                          complete
                            ? "border-status-success bg-status-success text-white"
                            : current
                              ? "border-brand-primary bg-brand-primary text-white ring-4 ring-brand-light"
                              : "border-line-strong bg-white text-content-muted"
                        }`}
                      >
                        {complete ? <CheckCircle2 size={17} /> : index + 1}
                      </span>
                      <span className="flex flex-col">
                        <span
                          className={`text-[13px] font-semibold ${
                            pending
                              ? "text-content-muted"
                              : current
                                ? "text-brand-primary"
                                : "text-status-success"
                          }`}
                        >
                          {stage.label}
                        </span>
                        {index === 0 && (
                          <span className="text-xs text-content-muted">
                            {formatDate(viewingApplication.applied_at)}
                          </span>
                        )}
                        {current && index !== 0 && (
                          <span className="text-xs text-brand-primary">
                            Current stage
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>

              {isTerminalStatus && (
                <div
                  role="status"
                  className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-[13px] ${
                    (viewingApplication.status === "REJECTED" || viewingApplication.status === "NO_SHOW")
                      ? "border-status-danger/20 bg-status-danger-light text-status-danger"
                      : "border-line-default bg-white text-content-secondary"
                  }`}
                >
                  {(viewingApplication.status === "REJECTED" || viewingApplication.status === "NO_SHOW") ? (
                    <XCircle size={18} className="mt-0.5 shrink-0" />
                  ) : (
                    <X size={18} className="mt-0.5 shrink-0" />
                  )}
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {viewingApplication.status === "REJECTED"
  ? "This application was rejected."
  : viewingApplication.status === "NO_SHOW"
    ? "The employer reported that you did not attend the scheduled work."
    : "This application was cancelled."}
                    {viewingApplication.employer_remark &&
                      ` ${viewingApplication.employer_remark}`}
                  </span>
                </div>
              )}
            </section>

            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-surface-page p-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-content-muted">
                  Expected Wages
                </dt>
                <dd className="mt-1 text-[13px] font-semibold text-brand-dark [overflow-wrap:anywhere]">
                  {formatExpectedSalary(viewingApplication.expected_salary, viewingApplication.expected_salary_type)}
                </dd>
              </div>
              {viewingApplication.cancellation_reason?.trim() && (
                <div className="rounded-xl bg-surface-page p-4 sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-content-muted">Cancellation reason</dt>
                  <dd className="mt-2 whitespace-pre-wrap break-words text-[13px] text-content-secondary">{viewingApplication.cancellation_reason}</dd>
                </div>
              )}
              {viewingApplication.no_show_reason?.trim() && (
                <div className="rounded-xl bg-status-danger-light p-4 sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-status-danger">Reason for non-attendance</dt>
                  <dd className="mt-2 whitespace-pre-wrap break-words text-[13px] text-status-danger">{viewingApplication.no_show_reason}</dd>
                </div>
              )}
              <div className="rounded-xl bg-surface-page p-4 sm:col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-wide text-content-muted">
                  Cover Letter
                </dt>
                <dd className="mt-2 whitespace-pre-line text-[13px] leading-6 text-content-secondary [overflow-wrap:anywhere]">
                  {coverLetter}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      );
    })()}

  {cancelTarget && (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-brand-dark/60 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="cancel-application-title"
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-4 shadow-xl">
        <h2 id="cancel-application-title" className="text-[15px] font-semibold text-brand-dark">Cancel application?</h2>
        <p className="mt-2 break-words text-[13px] text-content-secondary">{cancelTarget.job_title || "This job application"}</p>
        <p className="mt-2 text-[13px] text-content-secondary">The employer will be notified of your cancellation and any reason you provide.</p>
        <form className="mt-4" onSubmit={(event) => { event.preventDefault(); void cancelApplication(); }}>
          <label htmlFor="cancel-reason" className="text-[13px] font-semibold text-content-secondary">
            Cancellation reason {cancelTarget.status === "SHORTLISTED" ? "(required, minimum 5 characters)" : "(optional)"}
          </label>
          <textarea id="cancel-reason" autoFocus rows={4} maxLength={1000}
            required={cancelTarget.status === "SHORTLISTED"}
            value={cancelReason} disabled={cancellingId !== null}
            aria-invalid={Boolean(cancelError)} aria-describedby="cancel-reason-hint"
            onChange={(event) => { setCancelReason(event.target.value); setCancelError(""); }}
            className="mt-2 w-full rounded-lg border border-line-strong p-3 text-base sm:text-body focus:border-brand-primary focus:outline-none"
            placeholder="Explain why you are cancelling this application." />
          <p id="cancel-reason-hint" className="mt-1 text-right text-xs text-content-muted">{cancelReason.length}/1000</p>
          {cancelError && <p role="alert" className="mt-2 break-words text-[13px] text-status-danger">{cancelError}</p>}
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button type="button" disabled={cancellingId !== null} onClick={() => setCancelTarget(null)}
              className="rounded-lg border border-line-default px-4 py-2 text-[13px] font-semibold text-content-secondary disabled:opacity-50">Keep application</button>
            <button type="submit" disabled={cancellingId !== null}
              className="inline-flex items-center gap-2 rounded-lg bg-status-danger px-4 py-2 text-[13px] font-semibold text-white hover:bg-status-danger disabled:opacity-50">
              {cancellingId !== null && <Loader2 size={15} className="animate-spin" />}
              {cancellingId !== null ? "Cancelling..." : "Confirm cancellation"}
            </button>
          </div>
        </form>
      </section>
    </div>
  )}
</div>

);
}