import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Link } from "react-router";
import axios from "axios";

import {
  AlertCircle,
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  UserCheck,
  UserX,
  UsersRound,
  X,
} from "lucide-react";

import api from "../../services/api";
import applicationsService, {
  type ApplicationStatus,
  type JobApplication as Application,
  formatExpectedSalary,
  canMarkApplicantNoShow,
  canReviewApplication,
  canViewApplicantContact,
  validateNoShowReason,
} from "../../services/applicationsService";
import Pagination, {
  usePagination,
} from "../../components/common/Pagination";
import NumericValue from "../../components/common/NumericValue";

// ==========================================
// TYPES
// ==========================================

type HiringFilter = "ALL" | ApplicationStatus;
type HiringAction = "shortlist" | "hire" | "complete" | "no-show";

interface EmployerJob {
  id: number;
  job_title: string;
  status: string;
  number_of_vacancies?: number;
  job_start_date?: string;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

// ==========================================
// HELPERS
// ==========================================

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;

    if (typeof data?.message === "string") {
      return data.message;
    }

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (data?.errors) {
      return Object.entries(data.errors)
        .map(
          ([field, value]) =>
            `${field}: ${
              Array.isArray(value) ? value.join(", ") : String(value)
            }`,
        )
        .join(" | ");
    }

    if (error.response?.status === 401) {
      return "Session expired. Please log in again.";
    }

    if (error.response?.status === 403) {
      return "You do not have permission to manage this application.";
    }

    return error.response
      ? `Request failed (${error.response.status}).`
      : "Unable to connect to backend.";
  }

  return error instanceof Error ? error.message : "Something went wrong.";
}

// Strip legacy applicant metadata without decoding or exposing personal details.
function getCleanCoverLetter(value?: string | null): string {
  const content = value?.trim() || "";
  const markerIndex = content.indexOf("[ODJ_APPLICANT_DETAILS_V1]");
  return markerIndex >= 0 ? content.slice(0, markerIndex).trim() : content;
}

function formatDate(date?: string): string {
  if (!date) return "Not available";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) {
    return date;
  }

  return value.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// User-friendly label shown instead of the raw backend status
function statusLabel(status: ApplicationStatus): string {
  switch (status) {
    case "NO_SHOW":
      return "Did Not Report";
    case "APPLIED":
      return "Applied";
    case "SHORTLISTED":
      return "Shortlisted";
    case "HIRED":
      return "Hired";
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
    case "REJECTED":
      return "Rejected";
    default:
      return String(status).replace(/_/g, " ");
  }
}

function statusStyles(status: ApplicationStatus) {
  switch (status) {
    case "SHORTLISTED":
      return "bg-status-shortlisted-light text-status-shortlisted ring-status-shortlisted/20";
    case "HIRED":
      return "bg-status-success-light text-status-success ring-status-success/20";
    case "COMPLETED":
      return "bg-status-success-light text-status-success ring-status-success/20";
    case "NO_SHOW":
    case "REJECTED":
      return "bg-status-danger-light text-status-danger ring-status-danger/20";
    case "CANCELLED":
      return "bg-surface-muted text-content-secondary ring-line-default";
    default:
      return "bg-status-info-light text-status-info ring-status-info/20";
  }
}

function getInitials(name?: string | null): string {
  const parts = (name || "Applicant").trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join("") || "A";
}

const FILTER_CHIPS: { value: HiringFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "APPLIED", label: "Applied" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "HIRED", label: "Hired" },
  { value: "COMPLETED", label: "Completed" },
  { value: "NO_SHOW", label: "Did Not Report" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "REJECTED", label: "Rejected" },
];

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function Hiring() {
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [jobId, setJobId] = useState("");
  const [applications, setApplications] = useState<Application[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingApplications, setLoadingApplications] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<HiringFilter>("ALL");

  const [selectedAction, setSelectedAction] = useState<{
    application: Application;
    action: HiringAction;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [noShowReason, setNoShowReason] = useState("");
  const [actionError, setActionError] = useState("");
  const requestSequence = useRef(0);

  const openAction = (application: Application, action: HiringAction) => {
    setNoShowReason("");
    setActionError("");
    setSelectedAction({ application, action });
  };

  // ========================================
  // LOAD EMPLOYER JOBS
  // ========================================

  const fetchJobs = useCallback(async () => {
    setLoadingJobs(true);
    setError("");

    try {
      const response = await api.post<ApiResponse<EmployerJob[]>>(
        "/jobs/my-jobs/",
        {},
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Unable to load employer jobs.",
        );
      }

      const results = Array.isArray(response.data.data)
        ? response.data.data
        : [];

      setJobs(results);

      setJobId((previous) => {
        if (results.some((job) => String(job.id) === previous)) {
          return previous;
        }

        return results.length ? String(results[0].id) : "";
      });
    } catch (err: unknown) {
      setJobs([]);
      setJobId("");
      setError(getErrorMessage(err));
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  // ========================================
  // LOAD APPLICATIONS
  // ========================================

  const fetchApplications = useCallback(async (selectedJob: string) => {
    const sequence = ++requestSequence.current;
    if (!selectedJob) {
      setApplications([]);
      setLoadingApplications(false);
      return;
    }
    setLoadingApplications(true);
    setError("");
    try {
      const results = await applicationsService.getJobApplicants(
        Number(selectedJob),
      );
      if (sequence !== requestSequence.current) return;
      setApplications(
        results.filter((item) => item.job === Number(selectedJob)),
      );
    } catch (err: unknown) {
      if (sequence !== requestSequence.current) return;
      setApplications([]);
      setError(getErrorMessage(err));
    } finally {
      if (sequence === requestSequence.current) setLoadingApplications(false);
    }
  }, []);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  useEffect(() => {
    setApplications([]);
    void fetchApplications(jobId);
    return () => {
      requestSequence.current += 1;
    };
  }, [jobId, fetchApplications]);

  // ========================================
  // STATISTICS
  // ========================================

  const stats = useMemo(() => {
    return {
      total: applications.length,
      shortlisted: applications.filter((item) => item.status === "SHORTLISTED")
        .length,
      hired: applications.filter((item) => item.status === "HIRED").length,
      noShow: applications.filter((item) => item.status === "NO_SHOW").length,
      completed: applications.filter((item) => item.status === "COMPLETED")
        .length,
    };
  }, [applications]);

  // ========================================
  // FILTER RESULTS
  // ========================================

  const filteredApplications = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return applications.filter((item) => {
      const statusMatches = filter === "ALL" || item.status === filter;

      const keywordMatches =
        !keyword ||
        String(item.id).includes(keyword) ||
        String(item.applicant).includes(keyword) ||
        (item.applicant_profile?.full_name || "")
          .toLowerCase()
          .includes(keyword) ||
        getCleanCoverLetter(item.cover_letter).toLowerCase().includes(keyword);

      return statusMatches && keywordMatches;
    });
  }, [applications, filter, search]);

  const {
    page,
    setPage,
    resetPage,
    paginatedItems: paginatedApplications,
  } = usePagination(filteredApplications);

  // ========================================
  // ACTION AVAILABILITY
  // ========================================

  const getAction = (status: ApplicationStatus): HiringAction | null => {
    if (status === "APPLIED") {
      return "shortlist";
    }

    if (status === "SHORTLISTED") {
      return "hire";
    }

    if (status === "HIRED") {
      return "complete";
    }

    return null;
  };

  // ========================================
  // UPDATE STATUS
  // ========================================

  const confirmAction = async () => {
    if (!selectedAction || saving) return;

    const { application, action } = selectedAction;

    if (action === "no-show") {
      const reasonError = validateNoShowReason(noShowReason);
      if (reasonError) {
        setActionError(reasonError);
        return;
      }
      const start = jobs.find((job) => job.id === application.job)
        ?.job_start_date;
      if (!canMarkApplicantNoShow(application.status, start)) {
        setActionError(
          "Only hired applicants can be reported on or after the job start date.",
        );
        return;
      }
    }
    setSaving(true);
    setActionError("");
    setError("");
    setMessage("");
    try {
      const result =
        action === "no-show"
          ? await applicationsService.markApplicantNoShow(
              application.id,
              noShowReason,
            )
          : action === "shortlist"
            ? await applicationsService.shortlistApplicant(application.id)
            : action === "hire"
              ? await applicationsService.hireApplicant(application.id)
              : await applicationsService.completeApplication(application.id);
      setApplications((previous) =>
        previous.map((item) =>
          item.id === application.id
            ? {
                ...item,
                status: result.status,
                no_show_reason: result.no_show_reason ?? item.no_show_reason,
                applicant_contact: canViewApplicantContact(result.status)
                  ? item.applicant_contact
                  : null,
              }
            : item,
        ),
      );
      setSelectedAction(null);
      setMessage(
        action === "no-show"
          ? "Applicant marked as Did Not Report."
          : "Hiring status updated successfully.",
      );
      await fetchApplications(jobId);
    } catch (err: unknown) {
      setActionError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const selectedJob = jobs.find((job) => String(job.id) === jobId);

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="mx-auto max-w-6xl space-y-3 pb-6 text-body text-content-secondary sm:space-y-4">
      {/* HEADER */}
      <div className="ui-employer-header flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-page-title font-semibold text-white">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
              <UserCheck size={18} />
            </span>
            Hiring Management
          </h1>

          <p className="mt-1 text-xs text-white/90">
            Shortlist candidates, confirm hiring, and complete hired work.
          </p>
        </div>

        <Link
          to="/contractor/applicants"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-line-strong bg-white px-3.5 py-2 text-xs font-semibold text-employer-primary transition hover:bg-employer-light sm:w-auto"
        >
          <ClipboardList size={14} />
          All Applicants
          <ArrowRight size={13} />
        </Link>
      </div>

      {/* ALERTS */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-status-danger/20 bg-status-danger-light px-3 py-2.5 text-xs text-status-danger"
        >
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-status-success/20 bg-status-success-light px-3 py-2.5 text-xs text-status-success"
        >
          <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
          <span className="min-w-0 break-words">{message}</span>
        </div>
      )}

      {/* JOB SELECTION */}
      <div className="rounded-xl border border-line-default bg-white p-3 shadow-ui-card">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="hiring-job"
              className="mb-1 block text-xs font-semibold text-brand-dark"
            >
              Select Your Job
            </label>

            <select
              id="hiring-job"
              value={jobId}
              disabled={loadingJobs || saving}
              onChange={(event) => {
                setJobId(event.target.value);
                setSearch("");
                setFilter("ALL");
                setMessage("");
                resetPage();
              }}
              className="w-full rounded-lg border border-line-default bg-white px-3 py-2 text-base sm:text-body outline-none transition focus:border-employer-primary focus:ring-2 focus:ring-employer-light disabled:bg-surface-muted"
            >
              {!jobs.length && (
                <option value="">No job postings available</option>
              )}

              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.job_title}
                </option>
              ))}
            </select>

            {selectedJob?.job_start_date && (
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-content-muted">
                <Clock3 size={12} />
                Job start date: {formatDate(selectedJob.job_start_date)}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={!jobId || loadingJobs || loadingApplications || saving}
            onClick={() => void fetchApplications(jobId)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong px-3.5 py-2 text-xs font-semibold text-employer-primary transition hover:bg-employer-light disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={loadingApplications ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* STATISTICS (tap a tile to filter) */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {[
          {
            label: "Applications",
            value: stats.total,
            icon: UsersRound,
            filterValue: "ALL" as HiringFilter,
            tone: "bg-employer-light text-employer-primary",
          },
          {
            label: "Shortlisted",
            value: stats.shortlisted,
            icon: ClipboardList,
            filterValue: "SHORTLISTED" as HiringFilter,
            tone: "bg-status-shortlisted-light text-status-shortlisted",
          },
          {
            label: "Hired",
            value: stats.hired,
            icon: UserCheck,
            filterValue: "HIRED" as HiringFilter,
            tone: "bg-status-success-light text-status-success",
          },
          {
            label: "Did Not Report",
            value: stats.noShow,
            icon: UserX,
            filterValue: "NO_SHOW" as HiringFilter,
            tone: "bg-status-danger-light text-status-danger",
          },
          {
            label: "Completed",
            value: stats.completed,
            icon: CheckCircle2,
            filterValue: "COMPLETED" as HiringFilter,
            tone: "bg-status-success-light text-status-success",
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = filter === item.filterValue;

          return (
            <button
              type="button"
              key={item.label}
              onClick={() => {
                setFilter(item.filterValue);
                resetPage();
              }}
              aria-pressed={active}
              className={`flex items-center gap-2.5 rounded-lg border bg-white px-2.5 py-2 text-left shadow-ui-card transition last:col-span-2 hover:border-employer-primary sm:last:col-span-1 ${
                active
                  ? "border-employer-primary ring-2 ring-employer-light"
                  : "border-line-default"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${item.tone}`}
              >
                <Icon size={15} />
              </span>

              <span className="min-w-0">
                <span className="block break-words text-label font-medium leading-tight text-content-muted">
                  {item.label}
                </span>
                <span className="block text-stat font-semibold leading-tight text-brand-dark">
                  {loadingApplications ? (
                    "—"
                  ) : (
                    <NumericValue>{item.value}</NumericValue>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="space-y-2.5 rounded-xl border border-line-default bg-white p-3 shadow-ui-card">
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted"
          />

          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              resetPage();
            }}
            placeholder="Search applicant name or ID"
            className="w-full rounded-lg border border-line-default py-2 pl-9 pr-3 text-base sm:text-body outline-none transition focus:border-employer-primary focus:ring-2 focus:ring-employer-light"
          />
        </div>

        <div
          className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5"
          role="group"
          aria-label="Filter hiring status"
        >
          {FILTER_CHIPS.map((chip) => {
            const active = filter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => {
                  setFilter(chip.value);
                  resetPage();
                }}
                aria-pressed={active}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? "border-employer-primary bg-employer-primary text-white"
                    : "border-line-default bg-white text-content-secondary hover:border-employer-primary hover:text-employer-primary"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* RESULT LIST */}
      {loadingJobs || loadingApplications ? (
        <div className="flex min-h-40 items-center justify-center gap-2.5 rounded-xl border border-line-default bg-white text-xs text-content-muted">
          <Loader2 size={18} className="animate-spin text-employer-primary" />
          Loading hiring records...
        </div>
      ) : !jobId ? (
        <div className="rounded-xl border border-line-default bg-white p-6 text-center">
          <BriefcaseBusiness size={30} className="mx-auto text-content-muted" />

          <h2 className="mt-2 text-base font-semibold text-brand-dark">
            No Jobs Available
          </h2>

          <p className="mt-1 text-xs text-content-muted">
            Create a job posting before managing hiring.
          </p>

          <Link
            to="/contractor/post-job"
            className="mt-3 inline-flex rounded-lg bg-employer-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-employer-dark"
          >
            Post a Job
          </Link>
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="rounded-xl border border-line-default bg-white p-6 text-center">
          <UsersRound size={30} className="mx-auto text-content-muted" />

          <h2 className="mt-2 text-base font-semibold text-brand-dark">
            No Matching Hiring Records
          </h2>

          <p className="mt-1 text-xs text-content-muted">
            {applications.length === 0
              ? "No applications have been received for this job yet."
              : "Try a different search or status filter."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-xs text-content-muted">
            Showing <NumericValue>{filteredApplications.length}</NumericValue>{" "}
            application{filteredApplications.length === 1 ? "" : "s"}
          </p>

          {paginatedApplications.map((application) => {
            const action = getAction(application.status);
            const coverLetter = getCleanCoverLetter(application.cover_letter);
            const applicantDetails = application.applicant_profile;
            const contact = canViewApplicantContact(application.status)
              ? application.applicant_contact
              : null;
            const startDate = jobs.find(
              (job) => job.id === application.job,
            )?.job_start_date;
            const noShowAllowed = canMarkApplicantNoShow(
              application.status,
              startDate,
            );
            const reviewEligible = canReviewApplication(
              application.status,
              true,
            );

            return (
              <article
                key={application.id}
                className="overflow-hidden rounded-xl border border-line-default bg-white shadow-ui-card"
              >
                <div className="p-3 sm:p-4">
                  {/* Top row: avatar, name, status */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-dark text-xs font-semibold text-white">
                        {getInitials(applicantDetails?.full_name)}
                      </span>

                      <div className="min-w-0">
                        <h3 className="break-words text-card-title font-semibold text-brand-dark">
                          {applicantDetails?.full_name || "Applicant"}
                        </h3>

                        <p className="flex items-center gap-1.5 text-[11px] text-content-muted">
                          <Clock3 size={11} />
                          Applied {formatDate(application.applied_at)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusStyles(
                        application.status,
                      )}`}
                    >
                      {statusLabel(application.status)}
                    </span>
                  </div>

                  {/* Salary + stage */}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-md bg-surface-muted px-3 py-2">
                      <p className="text-[11px] leading-tight text-content-muted">
                        Expected Salary
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold leading-tight text-brand-dark">
                        {formatExpectedSalary(
                          application.expected_salary,
                          application.expected_salary_type,
                        )}
                      </p>
                    </div>

                    <div className="rounded-md bg-surface-muted px-3 py-2">
                      <p className="text-[11px] leading-tight text-content-muted">
                        Current Stage
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold leading-tight text-brand-dark">
                        {statusLabel(application.status)}
                      </p>
                    </div>
                  </div>

                  {/* Applicant details */}
                  {applicantDetails && (
                    <div className="mt-2 rounded-md border border-employer-light bg-employer-light/50 px-3 py-2.5">
                      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                        <div className="flex items-start gap-2">
                          <Mail
                            size={13}
                            className="mt-0.5 shrink-0 text-content-muted"
                          />
                          <div className="min-w-0">
                            <dt className="text-[11px] leading-tight text-content-muted">
                              Email
                            </dt>
                            <dd className="break-words text-xs font-semibold text-brand-dark">
                              {contact?.email || "Visible after hiring"}
                            </dd>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <Phone
                            size={13}
                            className="mt-0.5 shrink-0 text-content-muted"
                          />
                          <div className="min-w-0">
                            <dt className="text-[11px] leading-tight text-content-muted">
                              Phone number
                            </dt>
                            <dd className="break-words text-xs font-semibold text-brand-dark">
                              {contact?.mobile_number || "Visible after hiring"}
                            </dd>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <MapPin
                            size={13}
                            className="mt-0.5 shrink-0 text-content-muted"
                          />
                          <div className="min-w-0">
                            <dt className="text-[11px] leading-tight text-content-muted">
                              District / State
                            </dt>
                            <dd className="break-words text-xs font-semibold text-brand-dark">
                              {[applicantDetails.district, applicantDetails.state]
                                .filter(Boolean)
                                .join(", ") || "Not provided"}
                            </dd>
                          </div>
                        </div>

                        <div>
                          <dt className="text-[11px] leading-tight text-content-muted">
                            Experience
                          </dt>
                          <dd className="break-words text-xs font-semibold text-brand-dark">
                            {applicantDetails.experience_years == null
                              ? "Not provided"
                              : `${applicantDetails.experience_years} years`}
                          </dd>
                        </div>

                        <div className="sm:col-span-2">
                          <dt className="text-[11px] leading-tight text-content-muted">
                            Skills
                          </dt>
                          <dd className="mt-0.5 flex flex-wrap gap-1">
                            {applicantDetails.skills?.length ? (
                              applicantDetails.skills.map((skill, index) => (
                                <span
                                  key={`${skill}-${index}`}
                                  className="rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-content-secondary ring-1 ring-inset ring-line-default"
                                >
                                  {skill}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs font-semibold text-brand-dark">
                                Not provided
                              </span>
                            )}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}

                  {/* Reasons */}
                  {application.cancellation_reason && (
                    <div className="mt-2 rounded-md bg-surface-muted px-3 py-2 text-xs">
                      <strong className="text-content-secondary">
                        Cancellation reason
                      </strong>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-content-secondary">
                        {application.cancellation_reason}
                      </p>
                    </div>
                  )}

                  {application.no_show_reason && (
                    <div className="mt-2 rounded-md border border-status-danger-light bg-status-danger-light px-3 py-2 text-xs text-status-danger">
                      <strong>Reason for not reporting</strong>
                      <p className="mt-0.5 whitespace-pre-wrap break-words">
                        {application.no_show_reason}
                      </p>
                    </div>
                  )}

                  {/* Intro video */}
                  {applicantDetails?.introduction_video && (
                    <div className="mt-2">
                      <p className="mb-1 text-xs font-semibold text-brand-dark">
                        Introduction video
                      </p>
                      <video
                        controls
                        preload="none"
                        src={applicantDetails.introduction_video}
                        className="max-h-48 w-full rounded-md bg-black"
                      />
                    </div>
                  )}

                  {/* Work history */}
                  {!!applicantDetails?.work_experiences?.length && (
                    <div className="mt-2 space-y-1.5">
                      <p className="text-xs font-semibold text-brand-dark">
                        Employment history
                      </p>
                      {applicantDetails.work_experiences.map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-md border border-line-default px-3 py-2 text-xs"
                        >
                          <p className="font-semibold text-content-primary">
                            {entry.job_title} — {entry.company_name}
                          </p>
                          <p className="text-[11px] text-content-muted">
                            {formatDate(entry.start_date)} –{" "}
                            {entry.is_current
                              ? "Present"
                              : formatDate(entry.end_date ?? undefined)}
                          </p>
                          {entry.description && (
                            <p className="mt-1 whitespace-pre-wrap break-words text-content-secondary">
                              {entry.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Cover letter */}
                  <div className="mt-2">
                    <p className="text-xs font-semibold text-content-muted">
                      Cover Letter
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-5 text-content-secondary">
                      {coverLetter || "No cover letter provided."}
                    </p>
                  </div>
                </div>

                {/* Footer actions */}
                <div className="flex flex-col gap-2 border-t border-line-default bg-surface-muted/60 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                  <p className="text-[11px] text-content-muted">
                    Updated {formatDate(application.updated_at)}
                  </p>

                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    {noShowAllowed && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => openAction(application, "no-show")}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-status-danger/20 bg-white px-3 py-2 text-xs font-semibold text-status-danger transition hover:bg-status-danger-light disabled:opacity-50 sm:w-auto"
                      >
                        <UserX size={13} />
                        Did Not Report
                      </button>
                    )}

                    {reviewEligible && (
                      <Link
                        to="/contractor/reviews"
                        className="inline-flex w-full items-center justify-center rounded-lg border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-employer-primary transition hover:bg-employer-light sm:w-auto"
                      >
                        Manage reviews
                      </Link>
                    )}

                    {action ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => openAction(application, action)}
                        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition disabled:opacity-50 sm:w-auto ${
                          action === "complete"
                            ? "bg-status-success hover:bg-green-800"
                            : "bg-employer-primary hover:bg-employer-dark"
                        }`}
                      >
                        {action === "shortlist"
                          ? "Shortlist Applicant"
                          : action === "hire"
                            ? "Confirm Hire"
                            : "Mark Completed"}
                        <ArrowRight size={13} />
                      </button>
                    ) : (
                      <span className="text-center text-[11px] font-medium text-content-muted sm:text-left">
                        {reviewEligible
                          ? "Review eligible"
                          : "No further hiring action available"}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!loadingJobs &&
        !loadingApplications &&
        filteredApplications.length > 0 && (
          <Pagination
            page={page}
            totalItems={filteredApplications.length}
            onPageChange={setPage}
          />
        )}

      {/* CONFIRMATION MODAL */}
      {selectedAction && (
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Confirm hiring action"
            className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  selectedAction.action === "no-show"
                    ? "bg-status-danger-light text-status-danger"
                    : "bg-employer-light text-employer-primary"
                }`}
              >
                {selectedAction.action === "no-show" ? (
                  <UserX size={18} />
                ) : (
                  <UserCheck size={18} />
                )}
              </span>

              <button
                type="button"
                disabled={saving}
                onClick={() => setSelectedAction(null)}
                aria-label="Close confirmation"
                className="rounded-lg p-1.5 text-content-muted hover:bg-surface-muted"
              >
                <X size={18} />
              </button>
            </div>

            <h2 className="mt-3 text-base font-semibold text-brand-dark">
              {selectedAction.action === "no-show"
                ? "Mark as Did Not Report"
                : selectedAction.action === "shortlist"
                  ? "Confirm Shortlisting"
                  : selectedAction.action === "hire"
                    ? "Confirm Hiring"
                    : "Confirm Completion"}
            </h2>

            <p className="mt-0.5 text-xs font-medium text-content-muted">
              {selectedAction.application.applicant_profile?.full_name ||
                "Applicant"}
            </p>

            <p className="mt-2.5 text-[13px] leading-6 text-content-secondary">
              {selectedAction.action === "no-show"
                ? "Use this if the hired applicant did not come to work on the job start date. Please share a short reason."
                : selectedAction.action === "complete"
                  ? "Confirm that this work has been completed."
                  : "Move this applicant to the next hiring stage?"}
            </p>

            {selectedAction.action === "no-show" && (
              <label className="mt-3 block text-xs font-semibold text-content-secondary">
                Reason (10–1,000 characters)
                <textarea
                  value={noShowReason}
                  onChange={(event) => {
                    setNoShowReason(event.target.value);
                    setActionError("");
                  }}
                  maxLength={1000}
                  rows={3}
                  disabled={saving}
                  placeholder="Example: Applicant did not arrive at the site and was not reachable by phone."
                  className="mt-1.5 w-full rounded-lg border border-line-strong p-2.5 text-base sm:text-body font-normal outline-none transition focus:border-employer-primary focus:ring-2 focus:ring-employer-light"
                />
                <span className="block text-right text-[11px] font-normal text-content-muted">
                  {noShowReason.length}/1000
                </span>
              </label>
            )}

            {actionError && (
              <p role="alert" className="mt-2 text-xs text-status-danger">
                {actionError}
              </p>
            )}

            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => setSelectedAction(null)}
                className="w-full rounded-lg border border-line-default px-5 py-2 text-xs font-semibold text-content-secondary hover:bg-surface-muted sm:w-auto"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void confirmAction()}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-2 text-xs font-semibold text-white disabled:opacity-50 sm:w-auto ${
                  selectedAction.action === "no-show"
                    ? "bg-status-danger hover:bg-red-700"
                    : "bg-employer-primary hover:bg-employer-dark"
                }`}
              >
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={14} />
                )}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}