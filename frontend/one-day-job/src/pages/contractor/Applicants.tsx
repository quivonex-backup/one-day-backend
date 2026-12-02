import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { Link, useSearchParams } from "react-router";
import axios from "axios";

import {
  AlertCircle,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Star,
  UserX,
  UsersRound,
  X,
} from "lucide-react";

import api from "../../services/api";
import {
  applicationsService,
  type JobApplication,
  type ApplicationStatus,
  formatExpectedSalary,
  canMarkApplicantNoShow,
  validateNoShowReason,
  canViewApplicantContact,
} from "../../services/applicationsService";
import reviewsService, {
  type UserRatingSummary,
} from "../../services/reviewsService";
import Pagination, {
  usePagination,
} from "../../components/common/Pagination";

interface Job {
  id: number;
  job_title: string;
  status: string;
  job_start_date?: string;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  count?: number;
  data?: T;
}

type ActionName =
  | "shortlist"
  | "reject"
  | "hire"
  | "complete"
  | "no-show";

type PendingAction = {
  application: JobApplication;
  action: ActionName;
} | null;

type StatusFilter = "ALL" | ApplicationStatus;

// ==========================================
// HELPERS
// ==========================================

function getErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error
      ? error.message
      : "Something went wrong. Please try again.";
  }

  const data = error.response?.data;

  if (
    data &&
    typeof data === "object" &&
    "message" in data &&
    typeof data.message === "string"
  ) {
    return data.message;
  }

  if (
    data &&
    typeof data === "object" &&
    "detail" in data &&
    typeof data.detail === "string"
  ) {
    return data.detail;
  }

  if (error.response?.status === 403) {
    return "You do not have permission for this action.";
  }

  if (!error.response) {
    return "Unable to connect to the backend.";
  }

  return "Request failed. Please try again.";
}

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
      return String(status).replaceAll("_", " ");
  }
}

function statusClass(status: ApplicationStatus): string {
  switch (status) {
    case "APPLIED":
      return "border-status-info/20 bg-status-info-light text-status-info";

    case "SHORTLISTED":
      return "border-status-shortlisted/20 bg-status-shortlisted-light text-status-shortlisted";

    case "HIRED":
      return "border-status-success/20 bg-status-success-light text-status-success";

    case "COMPLETED":
      return "border-status-success/20 bg-status-success-light text-status-success";

    case "NO_SHOW":
    case "REJECTED":
      return "border-status-danger/20 bg-status-danger-light text-status-danger";

    default:
      return "border-line-default bg-surface-muted text-content-secondary";
  }
}

// Remove legacy applicant metadata without exposing private contact details.
function getCleanCoverLetter(value?: string | null): string {
  const content = value?.trim() || "";
  const markerIndex = content.indexOf("[ODJ_APPLICANT_DETAILS_V1]");
  return (markerIndex >= 0 ? content.slice(0, markerIndex) : content).trim();
}

function getInitials(name?: string | null): string {
  const parts = (name || "Applicant").trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join("") || "A";
}

const FILTER_CHIPS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "APPLIED", label: "Applied" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "HIRED", label: "Hired" },
  { value: "COMPLETED", label: "Completed" },
  { value: "NO_SHOW", label: "Did Not Report" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function Applicants() {
  const [searchParams] = useSearchParams();
  const requestedJobId = searchParams.get("job_id") || "";
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] =
    useState(requestedJobId);

  const [applications, setApplications] =
    useState<JobApplication[]>([]);

  const [loadingJobs, setLoadingJobs] =
    useState(true);

  const [loadingApplicants, setLoadingApplicants] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("ALL");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [selectedApplication, setSelectedApplication] =
    useState<JobApplication | null>(null);

  const [detailsLoading, setDetailsLoading] =
    useState(false);

  const [applicantRating, setApplicantRating] =
    useState<UserRatingSummary | null>(null);

  const [pendingAction, setPendingAction] =
    useState<PendingAction>(null);

  const [noShowReason, setNoShowReason] = useState("");
  const [actionError, setActionError] = useState("");

  const [actionLoading, setActionLoading] =
    useState(false);

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    setError("");

    try {
      const response = await api.post<ApiResponse<Job[]>>(
        "/jobs/my-jobs/",
        {},
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            "Unable to load your job posts.",
        );
      }

      const jobList = Array.isArray(response.data.data)
        ? response.data.data
        : [];

      setJobs(jobList);

      setSelectedJobId((currentJobId) => {
        const jobStillExists = jobList.some(
          (job) => String(job.id) === currentJobId,
        );

        if (jobStillExists) {
          return currentJobId;
        }

        return jobList.length
          ? String(jobList[0].id)
          : "";
      });
    } catch (err: unknown) {
      setError(getErrorMessage(err));
      setJobs([]);
      setSelectedJobId("");
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  const loadApplicants = useCallback(
    async (
      jobId: string,
      showRefreshLoader = false,
    ) => {
      if (!jobId) {
        setApplications([]);
        return;
      }

      if (showRefreshLoader) {
        setRefreshing(true);
      } else {
        setLoadingApplicants(true);
      }

      setError("");

      try {
        const response = await api.post<
          ApiResponse<JobApplication[]>
        >("/applications/applicants/", {
          job_id: Number(jobId),
        });

        if (!response.data.success) {
          throw new Error(
            response.data.message ||
              "Unable to load applicants.",
          );
        }

        setApplications(
          Array.isArray(response.data.data)
            ? response.data.data
            : [],
        );
      } catch (err: unknown) {
        setError(getErrorMessage(err));
        setApplications([]);
      } finally {
        setLoadingApplicants(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    void loadApplicants(selectedJobId);
  }, [selectedJobId, loadApplicants]);

  const filteredApplications = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return applications.filter((application) => {
      const matchesStatus =
        statusFilter === "ALL" ||
        application.status === statusFilter;

      const matchesSearch =
        !keyword ||
        String(application.id).includes(keyword) ||
        String(application.applicant).includes(keyword) ||
        application.applicant_profile?.full_name
          ?.toLowerCase()
          .includes(keyword) ||
        getCleanCoverLetter(application.cover_letter)
          .toLowerCase()
          .includes(keyword);

      return matchesStatus && matchesSearch;
    });
  }, [applications, search, statusFilter]);
  const {
    page,
    setPage,
    resetPage,
    paginatedItems: paginatedApplications,
  } = usePagination(filteredApplications);

  const stats = useMemo(() => {
    return {
      total: applications.length,
      applied: applications.filter(
        (item) => item.status === "APPLIED",
      ).length,
      shortlisted: applications.filter(
        (item) => item.status === "SHORTLISTED",
      ).length,
      hired: applications.filter(
        (item) => item.status === "HIRED",
      ).length,
    };
  }, [applications]);

  const viewApplicant = async (
    application: JobApplication,
  ) => {
    setSelectedApplication(application);
    setApplicantRating(null);
    setDetailsLoading(true);
    setError("");

    try {
      const [detailsResult, ratingResult] = await Promise.allSettled([
        applicationsService.getApplicantDetails(application.id),
        reviewsService.getUserRating(application.applicant),
      ]);

      if (detailsResult.status === "rejected") {
        throw detailsResult.reason;
      }

      setSelectedApplication(detailsResult.value);

      // A missing rating must not prevent the job poster from opening
      // the applicant details. It simply means no completed-job review
      // is available for this worker yet.
      setApplicantRating(
        ratingResult.status === "fulfilled"
          ? ratingResult.value
          : null,
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setDetailsLoading(false);
    }
  };

  const runAction = async () => {
    if (!pendingAction || actionLoading) return;

    const { application, action } = pendingAction;
    setActionError("");
    if (action === "no-show") {
      const validation = validateNoShowReason(noShowReason);
      if (validation) { setActionError(validation); return; }
      if (!canReportNoShow(application)) {
        setActionError("Did Not Report can only be marked for hired applicants on or after the job start date.");
        return;
      }
    }

    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      const result = action === "no-show"
        ? await applicationsService.markApplicantNoShow(application.id, noShowReason)
        : action === "shortlist"
          ? await applicationsService.shortlistApplicant(application.id)
          : action === "reject"
            ? await applicationsService.rejectApplicant(application.id)
            : action === "hire"
              ? await applicationsService.hireApplicant(application.id)
              : await applicationsService.completeApplication(application.id);
      const nextStatus = result.status;
      const updatedFields = {
        status: nextStatus,
        ...(action === "no-show" ? { no_show_reason: result.no_show_reason ?? noShowReason.trim() } : {}),
        ...(!canViewApplicantContact(nextStatus) ? { applicant_contact: null } : {}),
      };

      setApplications((previous) =>
        previous.map((item) =>
          item.id === application.id
            ? {
                ...item,
                ...updatedFields,
              }
            : item,
        ),
      );

      setSelectedApplication((previous) =>
        previous?.id === application.id
          ? {
              ...previous,
              ...updatedFields,
            }
          : previous,
      );

      setMessage(
        action === "no-show" ? "Applicant marked as Did Not Report." : "Applicant status updated successfully.",
      );

      setPendingAction(null);
      setNoShowReason("");
      await loadApplicants(selectedJobId, true);
    } catch (err: unknown) {
      setActionError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  function canReportNoShow(application: JobApplication) {
    return canMarkApplicantNoShow(application.status, jobs.find(job => job.id === application.job)?.job_start_date);
  }

  function canShortlist(status: ApplicationStatus) {
    return status === "APPLIED";
  }

  function canReject(status: ApplicationStatus) {
    return (
      status === "APPLIED" ||
      status === "SHORTLISTED"
    );
  }

  function canHire(status: ApplicationStatus) {
    return status === "SHORTLISTED";
  }

  function canComplete(status: ApplicationStatus) {
    return status === "HIRED";
  }

  function actionLabel(action: ActionName): string {
    switch (action) {
      case "no-show":
        return "Did Not Report";
      case "shortlist":
        return "Shortlist";

      case "reject":
        return "Reject";

      case "hire":
        return "Hire";

      default:
        return "Complete Job";
    }
  }

  const selectedApplicantName = selectedApplication
    ? selectedApplication.applicant_profile?.full_name || "Applicant"
    : "";
  const selectedPhoneNumber = selectedApplication && canViewApplicantContact(selectedApplication.status)
    ? selectedApplication.applicant_contact?.mobile_number || ""
    : "";
  const selectedEmail = selectedApplication && canViewApplicantContact(selectedApplication.status)
    ? selectedApplication.applicant_contact?.email || ""
    : "";

  const selectedJob = jobs.find((job) => String(job.id) === selectedJobId);

  // Shared action dropdown (same options for table and mobile card)
  const renderActionSelect = (
    application: JobApplication,
    applicantName: string,
    placeholder: string,
    className: string,
  ) => (
    <select
      aria-label={`Actions for ${applicantName}`}
      defaultValue=""
      onChange={(event) => {
        const action = event.target.value as ActionName | "";
        if (action) {
          setNoShowReason("");
          setActionError("");
          setPendingAction({ application, action });
        }
        event.currentTarget.value = "";
      }}
      className={className}
    >
      <option value="" className="bg-white text-content-secondary">{placeholder}</option>
      {canShortlist(application.status) && <option value="shortlist" className="bg-white text-content-secondary">Shortlist</option>}
      {canHire(application.status) && <option value="hire" className="bg-white text-content-secondary">Hire</option>}
      {canComplete(application.status) && <option value="complete" className="bg-white text-content-secondary">Complete Job</option>}
      {canReportNoShow(application) && <option value="no-show" className="bg-white text-content-secondary">Did Not Report</option>}
      {canReject(application.status) && <option value="reject" className="bg-white text-content-secondary">Reject</option>}
    </select>
  );

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-3 pb-6 text-body text-content-secondary sm:space-y-4">
      {/* HEADER */}
      <div className="ui-employer-header !bg-orange-600 !bg-none flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-page-title font-semibold text-white">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
              <UsersRound size={18} />
            </span>
            Job Applicants
          </h1>

          <p className="mt-1 text-xs text-white/90">
            Review applicants and update their hiring status.
          </p>
        </div>

        <Link
          to="/contractor/manage-jobs"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-orange-200 bg-white px-3.5 py-2 text-xs font-semibold text-orange-600 transition hover:bg-orange-50 sm:w-auto"
        >
          <BriefcaseBusiness size={14} />
          My Job Posts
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
      <section className="rounded-xl border border-line-default bg-white p-3 shadow-ui-card">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="job-select"
              className="mb-1 block text-xs font-semibold text-brand-dark"
            >
              Select Your Job Post
            </label>

            <select
              id="job-select"
              value={selectedJobId}
              disabled={
                loadingJobs ||
                actionLoading ||
                loadingApplicants ||
                refreshing ||
                !jobs.length
              }
              onChange={(event) => {
                setSelectedJobId(event.target.value);
                setSearch("");
                setStatusFilter("ALL");
                setSelectedApplication(null);
                resetPage();
              }}
              className="w-full rounded-lg border border-line-default bg-white px-3 py-2 text-base sm:text-sm outline-none transition focus:border-orange-600 focus:ring-2 focus:ring-orange-50 disabled:bg-surface-muted"
            >
              {!jobs.length && (
                <option value="">No job posts available</option>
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
                Job start date: {formatDate(selectedJob.job_start_date).split(",")[0]}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={
              !selectedJobId ||
              loadingApplicants ||
              refreshing ||
              actionLoading
            }
            onClick={() => void loadApplicants(selectedJobId, true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-orange-200 px-3.5 py-2 text-xs font-semibold text-orange-600 transition hover:bg-orange-50 disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </section>

      {/* STATISTICS (tap a tile to filter) */}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {[
          {
            label: "Total",
            value: stats.total,
            icon: UsersRound,
            filterValue: "ALL" as StatusFilter,
            tone: "bg-orange-50 text-orange-600",
          },
          {
            label: "Applied",
            value: stats.applied,
            icon: ClipboardList,
            filterValue: "APPLIED" as StatusFilter,
            tone: "bg-status-info-light text-status-info",
          },
          {
            label: "Shortlisted",
            value: stats.shortlisted,
            icon: Star,
            filterValue: "SHORTLISTED" as StatusFilter,
            tone: "bg-status-shortlisted-light text-status-shortlisted",
          },
          {
            label: "Hired",
            value: stats.hired,
            icon: CheckCircle2,
            filterValue: "HIRED" as StatusFilter,
            tone: "bg-status-success-light text-status-success",
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = statusFilter === item.filterValue;

          return (
            <button
              type="button"
              key={item.label}
              onClick={() => {
                setStatusFilter(item.filterValue);
                resetPage();
              }}
              aria-pressed={active}
              className={`flex items-center gap-2.5 rounded-lg border bg-white px-2.5 py-2 text-left shadow-ui-card transition hover:border-orange-200 ${
                active
                  ? "border-orange-600 ring-2 ring-orange-50"
                  : "border-line-default"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${item.tone}`}
              >
                <Icon size={15} />
              </span>

              <span className="min-w-0">
                <span className="block break-words text-[11px] font-medium leading-tight text-content-muted">
                  {item.label}
                </span>
                <span className="block text-stat font-semibold leading-tight text-brand-dark">
                  {loadingApplicants ? "—" : item.value}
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
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              resetPage();
            }}
            placeholder="Search applicant name, ID or cover letter..."
            className="w-full rounded-lg border border-line-default py-2 pl-9 pr-3 text-base sm:text-sm outline-none transition focus:border-orange-600 focus:ring-2 focus:ring-orange-50"
          />
        </div>

        <div
          className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5"
          role="group"
          aria-label="Filter applicant status"
        >
          {FILTER_CHIPS.map((chip) => {
            const active = statusFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => {
                  setStatusFilter(chip.value);
                  resetPage();
                }}
                aria-pressed={active}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? "border-orange-600 bg-orange-600 text-white"
                    : "border-line-default bg-white text-content-secondary hover:border-orange-200 hover:text-orange-600"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* RESULTS */}
      {loadingJobs || loadingApplicants ? (
        <div className="flex min-h-40 items-center justify-center gap-2.5 rounded-xl border border-line-default bg-white text-xs text-content-muted">
          <Loader2 size={18} className="animate-spin text-orange-600" />
          Loading applicants...
        </div>
      ) : !selectedJobId ? (
        <div className="rounded-xl border border-line-default bg-white p-6 text-center">
          <BriefcaseBusiness size={30} className="mx-auto text-content-muted" />

          <h2 className="mt-2 text-base font-bold text-brand-dark">
            No Job Posts Available
          </h2>

          <p className="mt-1 text-xs text-content-muted">
            Create a job post first. Applicants will appear here.
          </p>

          <Link
            to="/contractor/post-job"
            className="mt-3 inline-flex rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-orange-800"
          >
            Post a Job
          </Link>
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="rounded-xl border border-line-default bg-white p-6 text-center">
          <ClipboardList size={30} className="mx-auto text-content-muted" />

          <h2 className="mt-2 text-base font-bold text-brand-dark">
            No Applicants Found
          </h2>

          <p className="mt-1 text-xs text-content-muted">
            {applications.length === 0
              ? "No user has applied for this job yet."
              : "Change search text or status filter."}
          </p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-line-default bg-white shadow-ui-card">
          {/* Desktop / tablet table */}
          <div className="hidden overflow-x-auto xl:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-surface-muted">
                <tr className="border-b border-line-default">
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted">Applicant</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted">Job Post</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted">Applied On</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted">Expected Salary</th>
                  <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-content-muted">Status</th>
                  <th className="w-[200px] whitespace-nowrap px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-content-muted">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedApplications.map((application) => {
                  const applicantName = application.applicant_profile?.full_name || "Applicant";
                  const jobTitle = selectedJob?.job_title || "Selected Job";
                  return (
                    <tr key={application.id} className="border-b border-line-default transition last:border-b-0 hover:bg-orange-50/40">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-dark text-[11px] font-bold text-white">
                            {getInitials(application.applicant_profile?.full_name)}
                          </span>
                          <span className="max-w-[170px] truncate text-xs font-semibold text-brand-dark">{applicantName}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-content-secondary"><span className="block max-w-[180px] truncate">{jobTitle}</span></td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-content-secondary">{formatDate(application.applied_at)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-brand-dark">{formatExpectedSalary(application.expected_salary, application.expected_salary_type)}</td>
                      <td className="px-3 py-2.5"><span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusClass(application.status)}`}>{statusLabel(application.status)}</span></td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <div className="flex items-center justify-end gap-2">
                          <button type="button" onClick={() => void viewApplicant(application)} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-orange-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-orange-600 transition hover:bg-orange-50"><Eye size={13} /> View</button>
                          {renderActionSelect(
                            application,
                            applicantName,
                            "Actions",
                            "h-8 w-[104px] shrink-0 rounded-lg border border-orange-600 bg-orange-600 px-2 text-[11px] font-semibold text-white outline-none transition hover:bg-orange-800 focus:ring-2 focus:ring-orange-600/30",
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile applicant cards */}
          <div className="space-y-2.5 p-2.5 xl:hidden">
            {paginatedApplications.map((application) => {
              const applicantName = application.applicant_profile?.full_name || "Applicant";
              const jobTitle = selectedJob?.job_title || "Selected Job";
              return (
                <article key={application.id} className="rounded-lg border border-line-default bg-white p-3 shadow-ui-card">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-dark text-xs font-bold text-white">
                        {getInitials(application.applicant_profile?.full_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-brand-dark">{applicantName}</p>
                        <p className="truncate text-[11px] text-content-muted">{jobTitle}</p>
                      </div>
                    </div>
                    <span className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusClass(application.status)}`}>{statusLabel(application.status)}</span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <div className="rounded-md bg-surface-muted px-2.5 py-1.5">
                      <p className="text-[10px] leading-tight text-content-muted">Applied On</p>
                      <p className="mt-0.5 text-xs font-medium leading-tight text-content-secondary">{formatDate(application.applied_at)}</p>
                    </div>
                    <div className="rounded-md bg-surface-muted px-2.5 py-1.5">
                      <p className="text-[10px] leading-tight text-content-muted">Expected Salary</p>
                      <p className="mt-0.5 text-xs font-semibold leading-tight text-brand-dark">{formatExpectedSalary(application.expected_salary, application.expected_salary_type)}</p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <button type="button" onClick={() => void viewApplicant(application)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-orange-200 bg-white px-3 py-2 text-xs font-semibold text-orange-600 transition hover:bg-orange-50"><Eye size={14} /> View Details</button>
                    {renderActionSelect(
                      application,
                      applicantName,
                      "Choose Action",
                      "h-9 min-w-0 flex-1 rounded-lg border border-orange-600 bg-orange-600 px-2 text-xs font-semibold text-white outline-none focus:ring-2 focus:ring-orange-600/30",
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="border-t border-line-default bg-surface-muted px-3 py-2 text-[11px] text-content-muted">
            Showing {paginatedApplications.length} of {filteredApplications.length} applicant(s)
          </div>
        </section>
      )}

      {!loadingJobs &&
        !loadingApplicants &&
        filteredApplications.length > 0 && (
          <Pagination
            page={page}
            totalItems={filteredApplications.length}
            onPageChange={setPage}
          />
        )}

      {/* APPLICANT DETAILS MODAL */}
      {selectedApplication && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-brand-dark/60 p-0 sm:items-center sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="application-details-title"
            className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 shadow-2xl sm:max-w-2xl sm:rounded-2xl sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-dark text-sm font-bold text-white">
                  {getInitials(selectedApplication.applicant_profile?.full_name)}
                </span>
                <div className="min-w-0">
                  <h2
                    id="application-details-title"
                    className="truncate text-base font-bold text-brand-dark"
                  >
                    {selectedApplicantName}
                  </h2>
                  <span
                    className={`mt-0.5 inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusClass(
                      selectedApplication.status,
                    )}`}
                  >
                    {statusLabel(selectedApplication.status)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close application details"
                onClick={() => setSelectedApplication(null)}
                className="rounded-lg p-1.5 text-content-muted transition hover:bg-surface-muted hover:text-content-primary"
              >
                <X size={18} />
              </button>
            </div>

            {detailsLoading ? (
              <div className="mt-6 flex items-center gap-2.5 text-xs text-orange-600">
                <Loader2 size={18} className="animate-spin" />
                Loading details...
              </div>
            ) : (
              <div className="mt-4 space-y-3.5">
                {/* Contact & basic details */}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-content-muted">
                    Applicant Details
                  </p>
                  <dl className="mt-1.5 grid gap-x-4 gap-y-2.5 rounded-lg bg-surface-muted p-3 sm:grid-cols-2">
                    <div className="flex items-start gap-2">
                      <Mail size={13} className="mt-0.5 shrink-0 text-content-muted" />
                      <div className="min-w-0">
                        <dt className="text-[11px] leading-tight text-content-muted">Email</dt>
                        <dd className="break-words text-xs font-semibold text-brand-dark">
                          {selectedEmail || "Available after hiring"}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Phone size={13} className="mt-0.5 shrink-0 text-content-muted" />
                      <div className="min-w-0">
                        <dt className="text-[11px] leading-tight text-content-muted">Phone number</dt>
                        <dd className="break-words text-xs font-semibold text-brand-dark">
                          {selectedPhoneNumber || "Available after hiring"}
                        </dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin size={13} className="mt-0.5 shrink-0 text-content-muted" />
                      <div className="min-w-0">
                        <dt className="text-[11px] leading-tight text-content-muted">Location</dt>
                        <dd className="break-words text-xs font-semibold text-brand-dark">
                          {[
                            selectedApplication.applicant_profile?.district,
                            selectedApplication.applicant_profile?.state,
                          ]
                            .filter(Boolean)
                            .join(", ") || "Not provided"}
                        </dd>
                      </div>
                    </div>
                    <div>
                      <dt className="text-[11px] leading-tight text-content-muted">Expected Salary</dt>
                      <dd className="text-xs font-semibold text-brand-dark">
                        {formatExpectedSalary(
                          selectedApplication.expected_salary,
                          selectedApplication.expected_salary_type,
                        )}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-[11px] leading-tight text-content-muted">Skills</dt>
                      <dd className="mt-1 flex flex-wrap gap-1">
                        {selectedApplication.applicant_profile?.skills?.length ? (
                          selectedApplication.applicant_profile.skills.map((skill, index) => (
                            <span
                              key={`${skill}-${index}`}
                              className="rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-content-secondary ring-1 ring-inset ring-line-default"
                            >
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs font-semibold text-brand-dark">Not provided</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Rating */}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-content-muted">
                    Worker Rating
                  </p>

                  {applicantRating?.total_reviews ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <Star size={16} className="fill-amber-400 text-amber-400" />
                      <span className="text-sm font-bold text-brand-dark">
                        {applicantRating.average_rating?.toFixed(1)} / 5
                      </span>
                      <span className="text-xs text-content-muted">
                        ({applicantRating.total_reviews} review
                        {applicantRating.total_reviews === 1 ? "" : "s"})
                      </span>
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-content-muted">
                      No ratings available yet.
                    </p>
                  )}
                </div>

                {/* Intro video */}
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wide text-content-muted">Introduction video</h3>
                  {selectedApplication.applicant_profile?.introduction_video ? (
                    <video key={selectedApplication.applicant_profile.introduction_video} src={selectedApplication.applicant_profile.introduction_video} controls preload="metadata" playsInline className="mt-1.5 max-h-64 w-full rounded-lg bg-brand-dark" />
                  ) : <p className="mt-1.5 text-xs text-content-muted">No introduction video provided.</p>}
                </div>

                {/* Employment history */}
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wide text-content-muted">Employment history</h3>
                  <p className="mt-1.5 text-xs text-content-secondary">{selectedApplication.applicant_profile?.experience_years != null ? `${selectedApplication.applicant_profile.experience_years} years of experience` : "Total experience not specified"}</p>
                  {(selectedApplication.applicant_profile?.work_experiences ?? []).length ? (
                    <div className="mt-1.5 space-y-1.5">{selectedApplication.applicant_profile?.work_experiences?.map(entry => (
                      <article key={entry.id} className="rounded-lg border border-line-default px-3 py-2">
                        <p className="break-words text-xs font-semibold text-content-primary">{entry.job_title}</p>
                        <p className="break-words text-xs text-content-secondary">{entry.company_name}</p>
                        <p className="mt-0.5 text-[11px] text-content-muted">{entry.start_date} – {entry.is_current ? "Present" : entry.end_date || "Not specified"}</p>
                        {entry.description && <p className="mt-1 whitespace-pre-wrap break-words text-xs text-content-secondary">{entry.description}</p>}
                      </article>
                    ))}</div>
                  ) : <p className="mt-1.5 text-xs text-content-muted">No employment history provided.</p>}
                </div>

                {selectedApplication.cancellation_reason && (
                  <div className="rounded-lg border border-line-default bg-surface-muted px-3 py-2">
                    <h3 className="text-xs font-bold text-content-primary">Cancellation reason</h3>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-xs text-content-secondary">{selectedApplication.cancellation_reason}</p>
                  </div>
                )}
                {selectedApplication.no_show_reason && (
                  <div className="rounded-lg border border-status-danger/20 bg-status-danger-light px-3 py-2">
                    <h3 className="text-xs font-bold text-status-danger">Reason for not reporting</h3>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-xs text-status-danger">{selectedApplication.no_show_reason}</p>
                  </div>
                )}

                {/* Cover letter */}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-content-muted">
                    Cover Letter
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-content-secondary">
                    {getCleanCoverLetter(selectedApplication.cover_letter) || "No cover letter provided."}
                  </p>
                </div>

                <p className="flex items-center gap-1.5 border-t border-line-default pt-2.5 text-[11px] text-content-muted">
                  <Clock3 size={12} />
                  Applied on {formatDate(selectedApplication.applied_at)}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONFIRM ACTION MODAL */}
      {pendingAction && (
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-brand-dark/60 p-0 sm:items-center sm:p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="applicant-action-title" className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-2xl">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                pendingAction.action === "no-show" || pendingAction.action === "reject"
                  ? "bg-status-danger-light text-status-danger"
                  : "bg-orange-50 text-orange-600"
              }`}
            >
              {pendingAction.action === "no-show" || pendingAction.action === "reject" ? (
                <UserX size={18} />
              ) : (
                <CheckCircle2 size={18} />
              )}
            </span>

            <h2 id="applicant-action-title" className="mt-3 text-base font-bold text-brand-dark">
              {pendingAction.action === "no-show"
                ? "Mark as Did Not Report?"
                : `${actionLabel(pendingAction.action)} Applicant?`}
            </h2>

            <p className="mt-0.5 text-xs font-medium text-content-muted">
              {pendingAction.application.applicant_profile?.full_name || "Applicant"}
            </p>

            <p className="mt-2.5 text-[13px] leading-6 text-content-secondary">
              {pendingAction.action === "no-show"
                ? "Use this if the hired applicant did not come to work on the job start date. Please share a short reason."
                : `Confirm that you want to ${actionLabel(pendingAction.action).toLowerCase()} this applicant.`}
            </p>

            {pendingAction.action === "no-show" && (
              <label className="mt-3 block text-xs font-semibold text-content-secondary">
                Reason (required)
                <textarea
                  value={noShowReason}
                  onChange={event => { setNoShowReason(event.target.value); setActionError(""); }}
                  maxLength={1000}
                  rows={3}
                  disabled={actionLoading}
                  className="mt-1.5 w-full rounded-lg border border-line-strong p-2.5 text-base sm:text-sm font-normal outline-none transition focus:border-orange-600 focus:ring-2 focus:ring-orange-50"
                  placeholder="Example: Applicant did not arrive at the site and was not reachable by phone."
                />
                <span className="block text-right text-[11px] font-normal text-content-muted">10–1000 characters · {noShowReason.length}/1000</span>
              </label>
            )}
            {actionError && <p role="alert" className="mt-2 break-words text-xs text-status-danger">{actionError}</p>}

            <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => { setPendingAction(null); setNoShowReason(""); setActionError(""); }}
                className="w-full rounded-lg border border-line-default px-5 py-2 text-xs font-semibold text-content-secondary hover:bg-surface-muted sm:w-auto"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void runAction()}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-2 text-xs font-semibold text-white disabled:opacity-60 sm:w-auto ${
                  pendingAction.action === "no-show" || pendingAction.action === "reject"
                    ? "bg-status-danger hover:bg-red-700"
                    : "bg-orange-600 hover:bg-orange-800"
                }`}
              >
                {actionLoading && <Loader2 size={14} className="animate-spin" />}
                {actionLoading
                  ? "Updating..."
                  : actionLabel(pendingAction.action)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}