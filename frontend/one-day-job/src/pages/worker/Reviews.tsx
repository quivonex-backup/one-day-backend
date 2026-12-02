import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useLocation } from "react-router";

import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Info,
  Loader2,
  MessageSquare,
  RefreshCw,
  Star,
  X,
} from "lucide-react";
import Pagination, {
  usePagination,
} from "../../components/common/Pagination";
import NumericValue from "../../components/common/NumericValue";

import api from "../../services/api";
import useAuth from "../../hooks/useAuth";

import applicationsService, {
  type JobApplication,
} from "../../services/applicationsService";

import reviewsService, {
  type Review,
  type ReviewRole,
  getReviewEligibility,
  getReviewErrorMessage,
  MAX_NO_SHOW_RATING,
  MIN_NO_SHOW_COMMENT_LENGTH,
} from "../../services/reviewsService";

// ==========================================
// TYPES
// ==========================================

type ReviewableApplication = JobApplication & { reviewRole: ReviewRole };

interface Job {
  id: number;
  job_title: string;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
}

type ToastType = "success" | "error" | "info";

interface ToastState {
  id: number;
  type: ToastType;
  message: string;
}

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
}

interface FormErrors {
  job?: string;
  candidate?: string;
  rating?: string;
  comment?: string;
}

// ==========================================
// THEME (worker = blue, contractor = orange)
// ==========================================
// Worker colours are exactly the original ones. Contractor uses the
// "employer-*" colours (orange) that the rest of your site already has.

interface PageTheme {
  headerGradient: string;
  headerLabel: string;
  headerText: string;
  headerButtonText: string;
  accentText: string;
  accentTextStrong: string;
  softBox: string;
  badge: string;
  solidButton: string;
  rowHover: string;
  softHover: string;
  inputFocus: string;
  infoBox: string;
  toastInfo: string;
}

const WORKER_THEME: PageTheme = {
  headerGradient: "from-brand-dark to-brand-primary",
  headerLabel: "text-line-default",
  headerText: "text-brand-light",
  headerButtonText: "text-brand-primary hover:bg-brand-light",
  accentText: "text-brand-primary",
  accentTextStrong: "text-brand-hover",
  softBox: "border-brand-light bg-brand-light",
  badge: "border-brand-light bg-brand-light text-brand-hover",
  solidButton: "bg-brand-primary hover:bg-brand-hover",
  rowHover: "hover:bg-brand-light/40",
  softHover: "hover:bg-brand-light",
  inputFocus:
    "border-line-default focus:border-brand-primary focus:ring-brand-light",
  infoBox: "border-brand-light bg-brand-light text-brand-dark",
  toastInfo: "border-line-default bg-brand-light text-brand-dark",
};

const CONTRACTOR_THEME: PageTheme = {
  headerGradient: "from-orange-600 to-orange-600",
  headerLabel: "text-orange-50",
  headerText: "text-orange-50",
  headerButtonText: "text-orange-600 hover:bg-orange-50",
  accentText: "text-orange-600",
  accentTextStrong: "text-orange-800",
  softBox: "border-orange-200 bg-orange-50",
  badge: "border-orange-200 bg-orange-50 text-orange-800",
  solidButton: "bg-orange-600 hover:bg-orange-800",
  rowHover: "hover:bg-orange-50/40",
  softHover: "hover:bg-orange-50",
  inputFocus:
    "border-line-default focus:border-orange-600 focus:ring-orange-50",
  infoBox: "border-orange-200 bg-orange-50 text-brand-dark",
  toastInfo: "border-line-default bg-orange-50 text-brand-dark",
};

// ==========================================
// HELPERS
// ==========================================

// Forces long unbroken strings to wrap instead of stretching the layout.
const WRAP = "[overflow-wrap:anywhere]";

// Shared table header style.
const TH_CLASS =
  "px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-content-muted";

const COMMENT_MAX = 500;

const RATING_LABELS = ["Poor", "Fair", "Good", "Very good", "Excellent"];

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// ==========================================
// SMALL UI PIECES
// ==========================================

/** Popup message pinned to the top of the screen. */
function Toast({
  toast,
  theme,
  onClose,
}: {
  toast: ToastState;
  theme: PageTheme;
  onClose: () => void;
}) {
  const styles: Record<ToastType, string> = {
    success: "border-status-success-light bg-status-success-light text-status-success",
    error: "border-status-danger-light bg-status-danger-light text-status-danger",
    info: theme.toastInfo,
  };

  const Icon =
    toast.type === "success"
      ? CheckCircle2
      : toast.type === "error"
        ? AlertCircle
        : Info;

  return (
    <div
      role={toast.type === "error" ? "alert" : "status"}
      className={`fixed inset-x-3 top-3 z-[140] mx-auto flex max-w-md items-start gap-2.5 rounded-xl border p-3 text-xs font-semibold shadow-lg sm:inset-x-auto sm:right-4 sm:top-4 sm:mx-0 sm:w-96 sm:text-sm ${styles[toast.type]}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />

      <span className={`min-w-0 flex-1 ${WRAP}`}>{toast.message}</span>

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss message"
        className="shrink-0 rounded-full p-1 transition hover:bg-black/5"
      >
        <X size={15} />
      </button>
    </div>
  );
}

/** Popup that asks the user to confirm before something is discarded. */
function ConfirmDialog({
  dialog,
  onClose,
}: {
  dialog: ConfirmState;
  onClose: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[130] flex items-end justify-center bg-brand-dark/60 p-3 sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
      >
        <h2
          id="confirm-title"
          className="text-base font-semibold text-brand-dark"
        >
          {dialog.title}
        </h2>

        <p
          id="confirm-message"
          className={`mt-1.5 text-xs text-content-secondary sm:text-sm ${WRAP}`}
        >
          {dialog.message}
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="w-full rounded-lg border border-line-default bg-white px-4 py-2.5 text-xs font-semibold text-content-secondary transition hover:bg-surface-muted sm:w-auto sm:text-sm"
          >
            {dialog.cancelLabel}
          </button>

          <button
            type="button"
            onClick={() => {
              dialog.onConfirm();
              onClose();
            }}
            className="w-full rounded-lg bg-status-danger px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-status-danger sm:w-auto sm:text-sm"
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function StarRating({
  rating,
  onSelect,
  maxRating = 5,
  disabled = false,
}: {
  rating: number;
  onSelect?: (value: number) => void;
  maxRating?: number;
  disabled?: boolean;
}) {
  return (
    <div
      className="flex items-center gap-0.5"
      role={onSelect ? "radiogroup" : "img"}
      aria-label={`Rating: ${rating} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={!onSelect || disabled || star > maxRating}
          onClick={() => onSelect?.(star)}
          role={onSelect ? "radio" : undefined}
          aria-checked={onSelect ? star === rating : undefined}
          aria-label={`${star} star${star === 1 ? "" : "s"}`}
          className={
            onSelect
              ? "cursor-pointer rounded-lg p-1.5 transition hover:bg-status-warning-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-status-warning disabled:cursor-not-allowed disabled:opacity-40"
              : "cursor-default"
          }
        >
          <Star
            size={onSelect ? 28 : 16}
            className={
              star <= rating
                ? "fill-amber-400 text-amber-400"
                : "text-line-strong"
            }
          />
        </button>
      ))}
    </div>
  );
}

// Runs `worker` for every item, but only `limit` at a time, so the backend
// is not hit with dozens of requests at once. One failure does not stop the rest.
async function mapWithLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;

  async function run() {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = { status: "fulfilled", value: await worker(items[index]) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, run),
  );

  return results;
}

// ==========================================
// PAGE
// ==========================================

export default function Reviews() {
  const { userId } = useAuth();

  // Role colour: contractor/employer pages are orange, everything else
  // (worker) keeps the original blue.
  // If your useAuth() already gives the role (for example `role`), you can
  // replace this one line with: const isContractor = role === "CONTRACTOR";
  const { pathname } = useLocation();
  const isContractor = /^\/(contractor|employer)(\/|$)/.test(pathname);
  const theme = isContractor ? CONTRACTOR_THEME : WORKER_THEME;

  const [reviews, setReviews] = useState<Review[]>([]);
  const [eligibleApplications, setEligibleApplications] =
    useState<ReviewableApplication[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Page-level load error (shown with a Try Again button)
  const [error, setError] = useState("");

  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState | null>(
    null,
  );

  const [formOpen, setFormOpen] = useState(false);

  // Job selected for review
  const [selectedJobId, setSelectedJobId] = useState("");

  // Application selected for review
  const [applicationId, setApplicationId] = useState("");

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const [submitting, setSubmitting] = useState(false);

  // Cards whose comment is expanded (mobile view)
  const [expandedIds, setExpandedIds] = useState<number[]>([]);

  const toggleExpanded = (id: number) => {
    setExpandedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const showToast = (type: ToastType, message: string): void => {
    setToast({ id: Date.now(), type, message });
  };

  const closeConfirmDialog = () => setConfirmDialog(null);

  // hide the popup message after a few seconds
  useEffect(() => {
    if (!toast) return;

    const timer = window.setTimeout(
      () => setToast(null),
      toast.type === "error" ? 6500 : 4500,
    );

    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadPageData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");
      setEligibleApplications([]);

      try {
        // Reviews where current user is applicant or job poster.
        const reviewRecords = await reviewsService.getReviews();

        setReviews(reviewRecords);

        // Load both roles for the shared review screen.
        const [workerResult, employerResult] = await Promise.allSettled([
          applicationsService.getMyApplications(),
          (async () => {
            const response = await api.post<ApiResponse<Job[]>>("/jobs/my-jobs/", {});
            if (!response.data.success || !Array.isArray(response.data.data)) {
              throw new Error(response.data.message || "Unable to load posted jobs.");
            }
            const results = await mapWithLimit(response.data.data, 3, async (job) => {
              const applicants = await applicationsService.getJobApplicants(job.id);
              return applicants.map((application) => ({
                ...application,
                job_title: application.job_title || job.job_title,
              }));
            });

            const loaded = results.flatMap((result) =>
              result.status === "fulfilled" ? result.value : [],
            );
            const firstFailure = results.find((result) => result.status === "rejected");

            // Only show an error if nothing could be loaded.
            if (loaded.length === 0 && firstFailure?.status === "rejected") {
              throw firstFailure.reason;
            }

            return loaded;
          })(),
        ]);
        const eligible: ReviewableApplication[] = [];
        if (workerResult.status === "fulfilled") {
          for (const application of workerResult.value) {
            if (getReviewEligibility(application.status, "APPLICANT", false, application.is_active !== false).allowed) {
              eligible.push({ ...application, reviewRole: "APPLICANT" });
            }
          }
        }
        if (employerResult.status === "fulfilled") {
          for (const application of employerResult.value) {
            if (getReviewEligibility(application.status, "EMPLOYER", false, application.is_active !== false).allowed) {
              eligible.push({ ...application, reviewRole: "EMPLOYER" });
            }
          }
        }
        setEligibleApplications(Array.from(new Map(eligible.map((item) => [item.id, item])).values()));
        if (workerResult.status === "rejected" || employerResult.status === "rejected") {
          const failures = [workerResult, employerResult].filter((result) => result.status === "rejected");
          setError(failures.map((result) => result.status === "rejected" ? getReviewErrorMessage(result.reason) : "").join(" | "));
        }
      } catch (err: unknown) {
        setEligibleApplications([]);
        setError(
          getReviewErrorMessage(err),
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadPageData();
  }, [loadPageData, userId]);

  const applicationsToReview = useMemo(() => {
    if (!userId) return [];
    return eligibleApplications.filter((application) => {
      // A user can give one review for one application.
      return !reviews.some(
        (review) =>
          review.application === application.id &&
          String(review.reviewer) === String(userId),
      );
    });
  }, [eligibleApplications, reviews, userId]);

  // Eligible applications are sourced from the authenticated participant endpoints.

  // One unique option for each eligible job.
  const jobsToReview = useMemo(() => {
    const jobMap = new Map<
      number,
      { id: number; title: string }
    >();

    applicationsToReview.forEach((application) => {
      jobMap.set(application.job, {
        id: application.job,
        title: application.job_title || "Untitled job",
      });
    });

    return Array.from(jobMap.values());
  }, [applicationsToReview]);

  // Review recipients shown after selecting a job.
  const candidatesForSelectedJob = useMemo(() => {
    if (!selectedJobId) {
      return [];
    }

    return applicationsToReview.filter(
      (application) =>
        String(application.job) === selectedJobId,
    );
  }, [applicationsToReview, selectedJobId]);

  const selectedCandidate = candidatesForSelectedJob.find(
    (application) => String(application.id) === applicationId,
  );
  const isNoShow = selectedCandidate?.status === "NO_SHOW";
  const maxRating = isNoShow ? MAX_NO_SHOW_RATING : 5;

  function getCandidateName(application: ReviewableApplication): string {
    if (application.reviewRole === "APPLICANT") return `${application.poster_name || "Job poster"} (Employer)`;
    return `${application.applicant_profile?.full_name || `Applicant #${application.applicant}`} (Worker)`;
  }

  const {
    page,
    setPage,
    paginatedItems: paginatedReviews,
  } = usePagination(reviews);

  // ========================================
  // REVIEW FORM
  // ========================================

  const formDirty =
    selectedJobId !== "" ||
    applicationId !== "" ||
    rating !== 5 ||
    comment.trim() !== "";

  const resetForm = () => {
    setSelectedJobId("");
    setApplicationId("");
    setRating(5);
    setComment("");
    setFormErrors({});
  };

  const openForm = () => {
    if (loading || refreshing || !userId) return;
    if (applicationsToReview.length === 0) {
      showToast("info", "You have no eligible applications waiting for a review.");
      return;
    }

    resetForm();
    setFormOpen(true);
  };

  const closeForm = () => {
    if (submitting) return;

    if (formDirty) {
      setConfirmDialog({
        title: "Discard your review?",
        message: "What you have entered has not been submitted.",
        confirmLabel: "Discard review",
        cancelLabel: "Keep writing",
        onConfirm: () => {
          resetForm();
          setFormOpen(false);
        },
      });
      return;
    }

    resetForm();
    setFormOpen(false);
  };

  // Close the form with Escape, and stop the page behind it from scrolling.
  useEffect(() => {
    if (!formOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !confirmDialog) {
        closeForm();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
    // closeForm reads the latest form state on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOpen, confirmDialog, formDirty, submitting]);

  const validateForm = (): FormErrors => {
    const errors: FormErrors = {};

    if (!selectedJobId) errors.job = "Please select a job.";
    if (!selectedCandidate) errors.candidate = "Please select an eligible review recipient.";
    if (!Number.isInteger(rating) || rating < 1 || rating > maxRating) {
      errors.rating = `Please choose a rating from 1 to ${maxRating} stars.`;
    }
    if (isNoShow && comment.trim().length < MIN_NO_SHOW_COMMENT_LENGTH) {
      errors.comment = `A no-show review requires at least ${MIN_NO_SHOW_COMMENT_LENGTH} characters.`;
    } else if (comment.trim().length > COMMENT_MAX) {
      errors.comment = `Comment must be ${COMMENT_MAX} characters or fewer.`;
    }

    return errors;
  };

  const submitReview = async () => {
    if (submitting) return;

    const errors = validateForm();
    setFormErrors(errors);

    if (Object.keys(errors).length > 0) {
      showToast(
        "error",
        errors.job ??
          errors.candidate ??
          errors.rating ??
          errors.comment ??
          "Please check the form.",
      );
      return;
    }

    if (!selectedCandidate) return;
    setSubmitting(true);

    try {
      const newReview = await reviewsService.createReview({
        application: Number(applicationId),
        rating,
        comment: comment.trim(),
      }, {
        applicationStatus: selectedCandidate.status,
        role: selectedCandidate.reviewRole,
        existingReviews: reviews,
        currentUserId: Number(userId),
        isActive: selectedCandidate.is_active !== false,
      });

      setReviews((previous) => [newReview, ...previous]);

      resetForm();
      setFormOpen(false);
      showToast("success", "Review submitted successfully.");
    } catch (err: unknown) {
      showToast(
        "error",
        getReviewErrorMessage(err),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getReviewLabel = (review: Review): string => {
    if (String(review.reviewer) === String(userId)) {
      return review.review_type === "EMPLOYEE_TO_EMPLOYER"
        ? "You reviewed the job poster"
        : "You reviewed the worker";
    }

    return review.review_type === "EMPLOYEE_TO_EMPLOYER"
      ? "Received from the worker"
      : "Received from the job poster";
  };

  // ========================================
  // UI
  // ========================================

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-3">
      {/* POPUPS */}
      {toast && (
        <Toast toast={toast} theme={theme} onClose={() => setToast(null)} />
      )}

      {confirmDialog && (
        <ConfirmDialog dialog={confirmDialog} onClose={closeConfirmDialog} />
      )}

      {/* HEADER */}
      <section
        className={`rounded-2xl bg-linear-to-br px-4 py-3.5 text-white shadow-ui-card sm:px-5 ${theme.headerGradient}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="rounded-xl bg-white/15 p-2 text-white">
              <MessageSquare size={20} />
            </span>

            <div className="min-w-0">
              <p
                className={`text-[11px] font-semibold uppercase tracking-wide ${theme.headerLabel}`}
              >
                Work Feedback
              </p>

              <h1 className="text-base font-semibold sm:text-page-title">Reviews</h1>

              <p className={`mt-0.5 max-w-2xl text-xs sm:text-sm ${theme.headerText}`}>
                Review completed work or eligible no-show applications, or view
                feedback you have received.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadPageData(true)}
              disabled={loading || refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw
                size={15}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              type="button"
              disabled={loading || refreshing || applicationsToReview.length === 0}
              onClick={openForm}
              title={
                applicationsToReview.length === 0
                  ? "No eligible applications are waiting for your review"
                  : undefined
              }
              className={`rounded-lg bg-white px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm ${theme.headerButtonText}`}
            >
              Write a Review
            </button>
          </div>
        </div>
      </section>

      {/* LOAD ERROR */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-status-danger-light bg-status-danger-light p-3 text-xs text-status-danger sm:text-sm"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />

          <div className="min-w-0">
            <p className="font-semibold">Reviews could not be loaded</p>

            <p className={`mt-1 ${WRAP}`}>{error}</p>

            <button
              type="button"
              onClick={() => void loadPageData()}
              className="mt-2 font-semibold underline"
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* STATISTICS */}
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 rounded-xl border border-line-default bg-white p-3 shadow-ui-card sm:p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-content-muted">
            Total Reviews
          </p>

          <p className="mt-1.5 text-stat font-semibold text-brand-dark">
            <NumericValue>{reviews.length}</NumericValue>
          </p>
        </div>

        <div
          className={`min-w-0 rounded-xl border p-3 shadow-ui-card sm:p-3 ${theme.softBox}`}
        >
          <p
            className={`text-[11px] font-semibold uppercase tracking-wide ${theme.accentText}`}
          >
            Jobs to Review
          </p>

          <p className={`mt-1.5 text-stat font-semibold ${theme.accentText}`}>
            <NumericValue>{applicationsToReview.length}</NumericValue>
          </p>
        </div>
      </div>

      {/* CONTENT */}
      {loading ? (
        <div className="flex min-h-64 items-center justify-center gap-3 rounded-2xl border border-line-default bg-white text-xs font-semibold text-content-secondary sm:text-sm">
          <Loader2 size={22} className={`animate-spin ${theme.accentText}`} />
          Loading reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl border border-line-default bg-white p-8 text-center shadow-ui-card">
          <MessageSquare size={40} className="mx-auto text-content-muted" />

          <h2 className="mt-3 text-lg font-semibold text-brand-dark">
            No Reviews Yet
          </h2>

          <p className="mx-auto mt-2 max-w-md text-xs text-content-muted sm:text-sm">
            Review completed work as a worker or employer, or eligible no-show applicants as an employer.
          </p>

          {applicationsToReview.length > 0 && (
            <button
              type="button"
              onClick={openForm}
              className={`mt-5 inline-flex rounded-xl px-4 py-2.5 text-xs font-semibold text-white sm:text-sm ${theme.solidButton}`}
            >
              Write a Review
            </button>
          )}
        </div>
      ) : (
        <>
          {/* MOBILE / TABLET: stacked cards (no horizontal scrolling) */}
          <section className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:hidden">
            {paginatedReviews.map((review) => {
              const expanded = expandedIds.includes(review.id);
              const text = review.comment || "No written comment.";
              const isLong = text.length > 120;

              return (
                <article
                  key={review.id}
                  className="min-w-0 rounded-xl border border-line-default bg-white p-3 shadow-ui-card"
                >
                  {/* Review type */}
                  <span
                    className={`inline-flex max-w-full rounded-full border px-2.5 py-1 text-[11px] font-semibold ${theme.badge}`}
                  >
                    <span className={`min-w-0 ${WRAP}`}>
                      {getReviewLabel(review)}
                    </span>
                  </span>

                  {/* Rating + date */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <StarRating rating={review.rating} />

                    <span className="inline-flex items-center gap-1.5 text-xs text-content-muted">
                      <CalendarDays
                        size={14}
                        className={`shrink-0 ${theme.accentText}`}
                      />
                      {formatDate(review.created_at)}
                    </span>
                  </div>

                  {/* Comment */}
                  <div className="mt-3 border-t border-surface-muted pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                      Comment
                    </p>

                    <p
                      className={`mt-0.5 whitespace-pre-line text-xs leading-5 text-content-secondary ${WRAP} ${
                        expanded ? "" : "line-clamp-3"
                      }`}
                    >
                      {text}
                    </p>

                    {isLong && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded(review.id)}
                        className={`mt-2 rounded-md border border-line-default bg-white px-3 py-1.5 text-xs font-semibold transition ${theme.accentTextStrong} ${theme.softHover}`}
                      >
                        {expanded ? "Show less" : "Read more"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          {/* DESKTOP: table (wide screens only) */}
          <section className="hidden overflow-hidden rounded-xl border border-line-default bg-white shadow-ui-card xl:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead className="bg-surface-muted">
                  <tr className="border-b border-line-default">
                    <th className={TH_CLASS}>Review Type</th>
                    <th className={TH_CLASS}>Rating</th>
                    <th className={TH_CLASS}>Comment</th>
                    <th className={`whitespace-nowrap ${TH_CLASS}`}>
                      Submitted On
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedReviews.map((review) => (
                    <tr
                      key={review.id}
                      className={`border-b border-surface-muted align-top transition last:border-b-0 ${theme.rowHover}`}
                    >
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${theme.badge}`}
                        >
                          {getReviewLabel(review)}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <StarRating rating={review.rating} />
                      </td>

                      <td className="max-w-[350px] px-4 py-3 text-xs leading-5 text-content-secondary">
                        <p
                          className="line-clamp-2"
                          title={review.comment || "No written comment."}
                        >
                          {review.comment || "No written comment."}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-xs text-content-secondary">
                        {formatDate(review.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-surface-muted bg-surface-muted px-4 py-2.5 text-xs text-content-muted">
              Showing {paginatedReviews.length} review(s) on this page
            </div>
          </section>
        </>
      )}

      {!loading && reviews.length > 0 && (
        <Pagination
          page={page}
          totalItems={reviews.length}
          onPageChange={setPage}
        />
      )}

      <aside
        className={`rounded-xl border p-3 text-xs leading-5 sm:text-sm ${theme.infoBox}`}
      >
        Individual reviews are visible to participants in the application. Overall rating summaries may be available publicly.
      </aside>

      {/* WRITE A REVIEW: bottom sheet on mobile, centered dialog on larger screens */}
      {formOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-brand-dark/60 sm:items-center sm:p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeForm();
            }
          }}
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-form-title"
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl sm:rounded-2xl sm:p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2
                  id="review-form-title"
                  className="text-base font-semibold text-brand-dark sm:text-page-title"
                >
                  Write a Review
                </h2>

                <p className="mt-1 text-xs text-content-muted sm:text-sm">
                  Choose an eligible application and share your experience.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={submitting}
                className="shrink-0 rounded-lg p-2 text-content-muted transition hover:bg-surface-muted disabled:opacity-50"
                aria-label="Close review form"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Step 1: Select an eligible job */}
              <div>
                <label
                  htmlFor="review-job"
                  className="mb-1.5 block text-xs font-semibold text-brand-dark sm:text-sm"
                >
                  1. Select Your Job
                </label>

                <select
                  id="review-job"
                  value={selectedJobId}
                  disabled={submitting}
                  onChange={(event) => {
                    setSelectedJobId(event.target.value);
                    setApplicationId("");
                    setRating(5);

                    setFormErrors((previous) => ({
                      ...previous,
                      job: undefined,
                      candidate: undefined,
                    }));
                  }}
                  aria-invalid={Boolean(formErrors.job)}
                  className={`w-full rounded-xl border bg-white px-3 py-3 text-sm outline-none focus:ring-2 disabled:bg-surface-muted ${
                    formErrors.job
                      ? "border-status-danger focus:border-status-danger focus:ring-status-danger-light"
                      : theme.inputFocus
                  }`}
                >
                  <option value="">Select job</option>

                  {jobsToReview.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title}
                    </option>
                  ))}
                </select>

                {formErrors.job && (
                  <p className="mt-1.5 text-xs font-medium text-status-danger">
                    {formErrors.job}
                  </p>
                )}
              </div>

              {/* Step 2: Select review recipient */}
              <div>
                <label
                  htmlFor="review-candidate"
                  className="mb-1.5 block text-xs font-semibold text-brand-dark sm:text-sm"
                >
                  2. Select Review Recipient
                </label>

                <select
                  id="review-candidate"
                  value={applicationId}
                  disabled={!selectedJobId || submitting}
                  onChange={(event) => {
                    const nextId = event.target.value;
                    setApplicationId(nextId);
                    const candidate = candidatesForSelectedJob.find((item) => String(item.id) === nextId);
                    setRating(candidate?.status === "NO_SHOW" ? 0 : 5);

                    setFormErrors((previous) => ({
                      ...previous,
                      candidate: undefined,
                    }));
                  }}
                  aria-invalid={Boolean(formErrors.candidate)}
                  className={`w-full rounded-xl border bg-white px-3 py-3 text-sm outline-none focus:ring-2 disabled:bg-surface-muted ${
                    formErrors.candidate
                      ? "border-status-danger focus:border-status-danger focus:ring-status-danger-light"
                      : theme.inputFocus
                  }`}
                >
                  <option value="">
                    {selectedJobId
                      ? "Select recipient"
                      : "First select a job"}
                  </option>

                  {candidatesForSelectedJob.map((application) => (
                    <option key={application.id} value={application.id}>
                      {getCandidateName(application)} — {application.status === "NO_SHOW" ? "No Show" : "Completed"}
                    </option>
                  ))}
                </select>

                {formErrors.candidate && (
                  <p className="mt-1.5 text-xs font-medium text-status-danger">
                    {formErrors.candidate}
                  </p>
                )}
              </div>

              {isNoShow && (
                <div className="rounded-xl border border-status-warning-light bg-status-warning-light p-3 text-sm text-status-warning">
                  <p className="font-semibold">No-show review</p>
                  <p>Only 1 or 2 stars are permitted. A comment of at least 10 characters is required.</p>
                  {selectedCandidate?.no_show_reason && <p className="mt-2 break-words">Reported reason: {selectedCandidate.no_show_reason}</p>}
                </div>
              )}
              {/* Rating */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-brand-dark sm:text-sm">
                  Rating
                </span>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <StarRating
                    rating={rating}
                    maxRating={maxRating}
                    disabled={submitting || !selectedCandidate}
                    onSelect={(value) => {
                      setRating(value);
                      setFormErrors((previous) => ({
                        ...previous,
                        rating: undefined,
                      }));
                    }}
                  />

                  <span className="text-xs font-semibold text-status-warning sm:text-sm">
                    {RATING_LABELS[rating - 1] || "Select rating"}
                  </span>
                </div>

                {formErrors.rating && (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-status-danger"
                  >
                    {formErrors.rating}
                  </p>
                )}
              </div>

              {/* Comment */}
              <div>
                <label
                  htmlFor="review-comment"
                  className="mb-1.5 flex items-baseline justify-between gap-2 text-xs font-semibold text-brand-dark sm:text-sm"
                >
                  <span>
                    Comment{" "}
                    <span className="font-normal text-content-muted">
                      {isNoShow ? "(required, min. 10 characters)" : "(optional)"}
                    </span>
                  </span>

                  <span
                    className={`text-xs font-normal ${
                      comment.length >= COMMENT_MAX
                        ? "text-status-danger"
                        : "text-content-muted"
                    }`}
                  >
                    {comment.length}/{COMMENT_MAX}
                  </span>
                </label>

                <textarea
                  id="review-comment"
                  value={comment}
                  disabled={submitting}
                  maxLength={COMMENT_MAX}
                  onChange={(event) => {
                    setComment(event.target.value);
                    setFormErrors((previous) => ({
                      ...previous,
                      comment: undefined,
                    }));
                  }}
                  rows={4}
                  placeholder={isNoShow ? "Describe the no-show incident..." : "Share your work experience..."}
                  aria-invalid={Boolean(formErrors.comment)}
                  className={`w-full resize-none rounded-xl border p-3 text-base outline-none focus:ring-2 disabled:bg-surface-muted sm:text-sm ${
                    formErrors.comment
                      ? "border-status-danger focus:border-status-danger focus:ring-status-danger-light"
                      : theme.inputFocus
                  }`}
                />

                {formErrors.comment && (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-status-danger"
                  >
                    {formErrors.comment}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-col-reverse gap-2 border-t border-surface-muted pt-4 sm:flex-row sm:justify-end sm:gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={closeForm}
                  className="w-full rounded-xl border border-line-default px-4 py-2.5 text-sm font-semibold text-content-secondary transition hover:bg-surface-muted disabled:opacity-50 sm:w-auto"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitReview()}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 sm:w-auto ${theme.solidButton}`}
                >
                  {submitting && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {submitting ? "Submitting..." : "Submit Review"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}