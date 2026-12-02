import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { Link, useNavigate, useParams } from "react-router";

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Bookmark,
  BookmarkCheck,
  BriefcaseBusiness,
  Building2,
  Bus,
  CalendarDays,
  CheckCircle2,
  IndianRupee,
  Link2,
  MapPin,
  Send,
  ShieldAlert,
  Users,
  Utensils,
  XCircle,
  Zap,
} from "lucide-react";

import api from "../../services/api";
import {
  applicationsService,
} from "../../services/applicationsService";
import profileService from "../../services/profileService";
import {
  getAccessToken,
  hasValidAccessToken,
  getUserEmail,
  getUserId,
} from "../../services/session";
import NumericValue from "../../components/common/NumericValue";
import SEO, { getSiteUrl } from "../../components/common/SEO";

// ==========================================
// TYPES
// ==========================================

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

interface Job {
  id: number;
  job_title: string;
  company_name?: string | null;
  job_description: string;
  responsibilities: string;
  requirements: string;

  salary_type: "HOURLY" | "DAILY" | "MONTHLY" | "YEARLY" | "NEGOTIABLE";
  daily_wage: string;
  hourly_wage?: string | number | null;
  other_benefits?: string;
  external_apply?: boolean;
  external_apply_url?: string;
  minimum_salary: string;
  maximum_salary: string;

  number_of_vacancies: number;

  address: string;
  pincode: string;

  working_days: string;
  start_time: string;
  end_time: string;

  job_start_date: string;
  job_end_date: string;
  application_deadline: string;

  food_provided: boolean;
  accommodation_provided: boolean;
  transport_provided: boolean;
  resume_required: boolean;

  gender_preference: "ANY" | "MALE" | "FEMALE";
  minimum_age: number;
  maximum_age: number;

  job_duration: "ONE_DAY" | "SHORT_TERM" | "PART_TIME" | "FULL_TIME";

  status: string;
  approved_by?: number | null;
  approved_at?: string | null;
  is_active?: boolean;
  district_name?: string | null;
  state_name?: string | null;
  created_at?: string | null;
  is_featured: boolean;
  is_urgent: boolean;
}

interface ApplicationResponse {
  id: number;
  job: number;
  applicant: number;
  cover_letter: string;
  expected_salary: string;
  status: string;
}

type SalaryFields = Pick<
  Job,
  "salary_type" | "hourly_wage" | "daily_wage" | "minimum_salary" | "maximum_salary"
>;

interface RecommendedJob extends SalaryFields {
  status?: string;
  approved_by?: number | null;
  approved_at?: string | null;
  id: number;
  job_title: string;
  address: string;
  pincode: string;
  job_duration: string;
  is_urgent?: boolean;
  is_featured?: boolean;
  application_deadline?: string;
  experience_level_name?: string | null;
  number_of_vacancies?: number;
}

// ==========================================
// CONSTANTS AND HELPERS
// ==========================================

type PaymentUnit = "" | "HOURLY" | "DAILY" | "MONTHLY" | "YEARLY";

function safeCareersUrl(value?: string): string | null {
  try {
    const url = new URL(value?.trim() || "");
    return url.protocol === "https:" && url.hostname && !url.username && !url.password
      ? url.href : null;
  } catch { return null; }
}

const SAVED_KEY = "oneday:saved-jobs";

// Inputs use 16px text on mobile (prevents iOS zoom-on-focus) and 13px on larger screens.
const INPUT_BASE =
  "mt-1.5 block w-full min-w-0 rounded-lg border px-3 py-2.5 text-base outline-none transition focus:ring-4 disabled:bg-surface-muted sm:text-[13px]";

function inputClass(hasError: boolean, extra = ""): string {
  return `${INPUT_BASE} ${
    hasError
      ? "border-status-danger focus:border-status-danger focus:ring-status-danger-light"
      : "border-line-strong focus:border-brand-primary focus:ring-brand-light"
  } ${extra}`.trim();
}

function getApplicantSkills(): string[] {
  const userId = getUserId();
  const email = getUserEmail();
  const storageKey = `oneday:worker-skills:${userId || email || "guest"}`;
  const raw = localStorage.getItem(storageKey);

  if (!raw) return [];

  try {
    const stored: unknown = JSON.parse(raw);
    if (
      typeof stored !== "object" ||
      stored === null ||
      !("selectedSkills" in stored) ||
      !Array.isArray(stored.selectedSkills)
    ) {
      return [];
    }

    return stored.selectedSkills.filter(
      (skill): skill is string =>
        typeof skill === "string" && skill.trim().length > 0,
    );
  } catch {
    return [];
  }
}

function money(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";

  const amount = Number(value);

  if (!Number.isFinite(amount)) return String(value);

  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function getSalary(job: SalaryFields): { amount: string; period: string } {
  if (job.salary_type === "NEGOTIABLE") {
    return { amount: "Negotiable", period: "" };
  }

  if (job.salary_type === "HOURLY") {
    const wage = money(job.hourly_wage);
    return wage && Number(job.hourly_wage) > 0
      ? { amount: wage, period: "/hour" }
      : { amount: "Not specified", period: "" };
  }

  if (job.salary_type === "DAILY") {
    const wage = money(job.daily_wage);

    return wage
      ? { amount: wage, period: "/day" }
      : { amount: "Not specified", period: "" };
  }

  const minimum = money(job.minimum_salary);
  const maximum = money(job.maximum_salary);
  const period = job.salary_type === "MONTHLY" ? "/month" : "/year";

  if (minimum && maximum) return { amount: `${minimum} – ${maximum}`, period };
  if (minimum || maximum) return { amount: minimum || maximum, period };

  return { amount: "Not specified", period: "" };
}

// Build structured data only from public, eligible job information.
function buildJobPosting(job: Job): Record<string, unknown> | undefined {
  const datePosted = job.created_at?.trim();
  const validThrough = job.application_deadline?.slice(0, 10);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => today.find((item) => item.type === type)?.value;
  const todayDate = `${part("year")}-${part("month")}-${part("day")}`;
  const validDate = (value: string | undefined): value is string =>
    Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
  if (job.status !== "PUBLISHED" || job.is_active !== true ||
      job.approved_by == null || !job.approved_at ||
      !(job.number_of_vacancies > 0) ||
      !job.job_title?.trim() || !job.job_description?.trim() ||
      !job.company_name?.trim() || !job.address?.trim() ||
      !job.district_name?.trim() || !job.state_name?.trim() ||
      !datePosted || !Number.isFinite(Date.parse(datePosted)) ||
      !validDate(validThrough) || validThrough < todayDate ||
      (job.job_end_date && job.job_end_date.slice(0, 10) < todayDate) ||
      (job.external_apply && !safeCareersUrl(job.external_apply_url))) return undefined;

  const escapeHtml = (value: string) => value.replace(/&/g, "&amp;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const description = [job.job_description, job.responsibilities, job.requirements]
    .filter((value) => value?.trim())
    .map((value) => `<p>${escapeHtml(value).replace(/\r?\n/g, "<br>")}</p>`).join("");
  const employmentTypes: Record<string, string> = {
    ONE_DAY: "TEMPORARY", SHORT_TERM: "TEMPORARY", PART_TIME: "PART_TIME", FULL_TIME: "FULL_TIME",
  };
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.job_title.trim(),
    description,
    datePosted,
    validThrough: `${validThrough}T23:59:59+05:30`,
    identifier: { "@type": "PropertyValue", name: "One Day Job", value: String(job.id) },
    hiringOrganization: { "@type": "Organization", name: job.company_name.trim() },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress", streetAddress: job.address.trim(),
        addressLocality: job.district_name.trim(), addressRegion: job.state_name.trim(),
        ...(job.pincode ? { postalCode: String(job.pincode) } : {}), addressCountry: "IN",
      },
    },
  };
  if (employmentTypes[job.job_duration]) schema.employmentType = employmentTypes[job.job_duration];
  const positive = (value: unknown): number | undefined => {
    const amount = Number(value);
    return Number.isFinite(amount) && amount > 0 ? amount : undefined;
  };
  const units: Record<string, string> = { HOURLY: "HOUR", DAILY: "DAY", MONTHLY: "MONTH", YEARLY: "YEAR" };
  const unitText = units[job.salary_type];
  let amount: Record<string, number> | undefined;
  if (job.salary_type === "HOURLY" || job.salary_type === "DAILY") {
    const value = positive(job.salary_type === "HOURLY" ? job.hourly_wage : job.daily_wage);
    if (value !== undefined) amount = { value };
  } else if (job.salary_type === "MONTHLY" || job.salary_type === "YEARLY") {
    const minValue = positive(job.minimum_salary);
    const maxValue = positive(job.maximum_salary);
    if (minValue !== undefined && maxValue !== undefined && minValue <= maxValue) {
      amount = { minValue, maxValue };
    } else if (minValue !== undefined && maxValue === undefined) amount = { value: minValue };
    else if (maxValue !== undefined && minValue === undefined) amount = { value: maxValue };
  }
  if (unitText && amount) schema.baseSalary = {
    "@type": "MonetaryAmount", currency: "INR",
    value: { "@type": "QuantitativeValue", ...amount, unitText },
  };
  return schema;
}

function buildJobStructuredData(job: Job): Record<string, unknown>[] | undefined {
  const posting = buildJobPosting(job);
  if (!posting) return undefined;
  const home = getSiteUrl("/");
  const jobs = getSiteUrl("/find-jobs");
  const detail = getSiteUrl(`/job/${job.id}`);
  if (!home || !jobs || !detail) return undefined;
  return [posting, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: home },
      { "@type": "ListItem", position: 2, name: "Find Local Jobs", item: jobs },
      { "@type": "ListItem", position: 3, name: job.job_title, item: detail },
    ],
  }];
}

function formatDate(dateValue: string): string {
  if (!dateValue) return "Not specified";

  const date = new Date(`${dateValue.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return dateValue;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(timeValue: string): string {
  if (!timeValue) return "Not specified";

  const [hour = "0", minute = "0"] = timeValue.split(":");

  const time = new Date();
  time.setHours(Number(hour), Number(minute), 0);

  return time.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDuration(duration: string): string {
  const labels: Record<string, string> = {
    ONE_DAY: "One day",
    SHORT_TERM: "Short term",
    PART_TIME: "Part time",
    FULL_TIME: "Full time",
  };

  return labels[duration] || duration;
}

function isDeadlineOver(deadline: string | null | undefined): boolean {
  if (!deadline) return false;

  const [year, month, day] = deadline.slice(0, 10).split("-").map(Number);

  const deadlineEnd = new Date(year, month - 1, day, 23, 59, 59, 999);

  return deadlineEnd.getTime() < Date.now();
}

function deadlineNote(deadline: string): { text: string; tone: string } {
  if (!deadline) return { text: "Open until filled", tone: "text-content-muted" };

  if (isDeadlineOver(deadline)) {
    return { text: "Applications closed", tone: "text-status-danger" };
  }

  const [year, month, day] = deadline.slice(0, 10).split("-").map(Number);
  const end = new Date(year, month - 1, day, 23, 59, 59, 999).getTime();
  const daysLeft = Math.ceil((end - Date.now()) / 86_400_000);

  if (daysLeft <= 1) return { text: "Last day to apply", tone: "text-status-danger" };

  if (daysLeft <= 3) {
    return {
      text: `${daysLeft} days left to apply`,
      tone: "text-status-warning",
    };
  }

  return {
    text: `${daysLeft} days left to apply`,
    tone: "text-content-muted",
  };
}

// Turns "- one\n- two" or "1. one\n2. two" into a clean list.
function toLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-•*·]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}

function readSaved(): number[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);

    return raw ? (JSON.parse(raw) as number[]) : [];
  } catch {
    return [];
  }
}

function writeSaved(ids: number[]): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(ids));
  } catch {
    // Browser storage may be unavailable.
  }
}

function hasToken(): boolean {
  return hasValidAccessToken();
}

function getErrorMessage(error: unknown): string {
  const responseData = (
    error as {
      response?: {
        data?: unknown;
      };
    }
  ).response?.data;

  if (typeof responseData === "object" && responseData !== null) {
    const values = Object.values(responseData as Record<string, unknown>);

    const firstValue = values[0];

    if (Array.isArray(firstValue) && typeof firstValue[0] === "string") {
      return firstValue[0];
    }

    if (typeof (responseData as { message?: unknown }).message === "string") {
      return (responseData as { message: string }).message;
    }

    if (typeof (responseData as { detail?: unknown }).detail === "string") {
      return (responseData as { detail: string }).detail;
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
}

// Client-side validation complements the Django serializer's server checks.
type ApplicationField =
  | "expected_salary"
  | "expected_salary_type"
  | "cover_letter";
type ApplicationErrors = Partial<Record<ApplicationField, string>>;

function validateApplicationField(
  field: ApplicationField,
  value: string,
): string {
  const trimmed = value.trim();
  switch (field) {
    case "expected_salary":
      if (!trimmed) return ""; // optional
      if (!/^(?:\d+)(?:\.\d{1,2})?$/.test(trimmed))
        return "Enter a valid amount with up to 2 decimal places.";
      if (!Number.isFinite(Number(trimmed)) || Number(trimmed) < 0)
        return "Expected salary must be zero or more.";
      return "";
    case "expected_salary_type":
      return ["", "HOURLY", "DAILY", "MONTHLY", "YEARLY"].includes(trimmed) ? "" : "Choose a valid payment unit.";
    case "cover_letter":
      if (!trimmed) return ""; // optional
      if (trimmed.length < 20)
        return "Write at least 20 characters or leave this blank.";
      return "";
  }
}

function validateApplication(
  expectedSalary: string,
  coverLetter: string,
  paymentUnit: PaymentUnit,
): ApplicationErrors {
  const values: Record<ApplicationField, string> = {
    expected_salary: expectedSalary,
    expected_salary_type: paymentUnit,
    cover_letter: coverLetter,
  };
  const errors: ApplicationErrors = {};
  (Object.keys(values) as ApplicationField[]).forEach((field) => {
    const message = validateApplicationField(field, values[field]);
    if (message) errors[field] = message;
  });
  if (paymentUnit && !(Number(expectedSalary) > 0)) errors.expected_salary = "Enter a positive amount when choosing a payment unit.";
  if (Number(expectedSalary) > 0 && !paymentUnit) errors.expected_salary_type = "Choose a payment unit.";
  if (Number(expectedSalary) > 99999999.99) errors.expected_salary = "Amount exceeds the supported limit.";
  return errors;
}

// ==========================================
// SMALL COMPONENTS
// ==========================================

// Naukri-style content card: white, subtle border, bold heading.
function VerifiedJobBadge({ job }: { job: { status?: string; approved_by?: number | null; approved_at?: string | null } }) {
  if (job.status !== "PUBLISHED" || job.approved_by == null || !job.approved_at) return null;
  return (
    <span title="Approved by platform admin" className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
      <CheckCircle2 size={13} aria-hidden="true" />
      Verified
    </span>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-line-default bg-white p-4 shadow-ui-card sm:p-5">
      <h2 className="text-base font-semibold text-brand-dark">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function TextBlock({ text }: { text: string }) {
  const lines = toLines(text);

  if (lines.length > 1) {
    return (
      <ul className="space-y-2">
        {lines.map((line, index) => (
          <li
            key={`${index}-${line}`}
            className="flex gap-2.5 text-body leading-5 text-content-secondary"
          >
            <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-content-muted" />
            <span className="min-w-0 break-words">{line}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <p className="whitespace-pre-line break-words text-body leading-5 text-content-secondary">
      {text}
    </p>
  );
}

// One "Label: value" row in the Role details block (like Naukri's Role / Industry / Employment Type list).
function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="text-content-muted">{label}</dt>
      <dd className="min-w-0 break-words font-medium text-brand-dark">
        {value}
      </dd>
    </div>
  );
}

// ==========================================
// PAGE
// ==========================================

export default function JobDetails() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const jobId = Number(slug);

  const [job, setJob] = useState<Job | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [expectedSalary, setExpectedSalary] = useState("");
  const [paymentUnit, setPaymentUnit] = useState<PaymentUnit>("");
  const [coverLetter, setCoverLetter] = useState("");

  const [profileLoadError, setProfileLoadError] = useState("");
  const [profileHasResume, setProfileHasResume] = useState<boolean | null>(
    null,
  );

  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState("");
  const [fieldTouched, setFieldTouched] = useState<
    Partial<Record<ApplicationField, boolean>>
  >({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [applySuccess, setApplySuccess] = useState("");
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [applicationStatusLoading, setApplicationStatusLoading] =
    useState(false);
  const [applicationStatusError, setApplicationStatusError] = useState("");
  const [applicationStatusRetry, setApplicationStatusRetry] = useState(0);

  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState("");
  const [recommendedJobs, setRecommendedJobs] = useState<RecommendedJob[]>([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [personalizedRecommendations, setPersonalizedRecommendations] =
    useState(false);

  const toastTimer = useRef<number | undefined>(undefined);

  const loggedIn = hasToken();

  useEffect(() => {
    let active = true;

    setAlreadyApplied(false);
    setApplicationStatusError("");

    if (!loggedIn) {
      setApplicationStatusLoading(false);
      return () => {
        active = false;
      };
    }

    setApplicationStatusLoading(true);

    applicationsService
      .getMyApplications()
      .then((applications) => {
        if (!active) return;

        const hasActiveApplication = applications.some(
          (application) =>
            application.job === jobId &&
            application.is_active !== false &&
            application.status !== "CANCELLED",
        );
        setAlreadyApplied((current) => current || hasActiveApplication);
      })
      .catch((error: unknown) => {
        if (active) {
          setApplicationStatusError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) {
          setApplicationStatusLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [jobId, loggedIn, applicationStatusRetry]);

  useEffect(() => {
    let active = true;

    if (!loggedIn) {
      setProfileHasResume(null);
      return () => {
        active = false;
      };
    }

    setProfileLoadError("");

    profileService
      .getProfile()
      .then((profile) => {
        if (!active) return;

        setProfileHasResume(Boolean(profile.resume));
      })
      .catch((error: unknown) => {
        if (active) {
          setProfileLoadError(getErrorMessage(error));
        }
      });

    return () => {
      active = false;
    };
  }, [loggedIn]);

  // ------------------------------------------
  // LOAD THE JOB (backend call unchanged)
  // ------------------------------------------

  useEffect(() => {
    const controller = new AbortController();

    async function loadJob() {
      if (!Number.isInteger(jobId) || jobId <= 0) {
        setLoadError("Invalid job link.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError("");
      setApplySuccess("");
      setApplyError("");
      setFieldTouched({});
      setSubmitAttempted(false);
      setRecommendedJobs([]);
      setJob(null);
      setExpectedSalary("");
      setPaymentUnit("");
      setCoverLetter("");

      try {
        const response = await api.post<ApiResponse<Job>>(
          "/jobs/public-detail/",
          { id: jobId },
          { signal: controller.signal },
        );

        if (!response.data.success) {
          throw new Error(response.data.message || "Unable to load this job.");
        }

        if (!controller.signal.aborted) {
          setJob(response.data.data);
        }
      } catch (error: unknown) {
        if (!controller.signal.aborted) {
          setLoadError(getErrorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadJob();

    window.scrollTo({ top: 0 });

    return () => controller.abort();
  }, [jobId]);

  // Recommended jobs: personalized matches for authenticated users with skills.
  // When none are available, use published jobs with similar titles as a fallback.
  // No new backend API or database changes are needed.
  useEffect(() => {
    if (!job) return;

    const controller = new AbortController();
    let active = true;
    const currentJobId = job.id;
    const currentJobTitle = job.job_title;

    setSaved(readSaved().includes(currentJobId));
    setRecommendedJobs([]);
    setPersonalizedRecommendations(false);
    setRecommendationsLoading(true);

    async function loadRecommendations(): Promise<void> {
      let results: RecommendedJob[] = [];
      let personalized = false;

      // The backend recommendation endpoint requires authentication and
      // returns jobs matching the current user's saved skills.
      if (loggedIn) {
        try {
          const response = await api.post<ApiResponse<RecommendedJob[]>>(
            "/jobs/recommended/",
            {
              page: 1,
              page_size: 12,
              skills: getApplicantSkills(),
            },
            { signal: controller.signal },
          );
          if (response.data.success && Array.isArray(response.data.data)) {
            results = response.data.data;
            personalized = results.some((item) => item.id !== currentJobId);
          }
        } catch {
          // Recommendations are optional; public suggestions remain available.
        }
      }

      // Fallback for guests and users without any skill-based matches.
      if (!results.some((item) => item.id !== currentJobId)) {
        personalized = false;
        const keyword = currentJobTitle.trim().split(/\s+/)[0] || "";
        for (const term of [keyword, ""]) {
          if (controller.signal.aborted) return;
          try {
            const response = await api.post<ApiResponse<RecommendedJob[]>>(
              "/jobs/search/",
              { keyword: term, page: 1, page_size: 30 },
              { signal: controller.signal },
            );
            if (response.data.success && Array.isArray(response.data.data)) {
              results = response.data.data;
              if (results.some((item) => item.id !== currentJobId)) break;
            }
          } catch {
            // A recommendation failure should never block the job detail page.
          }
        }
      }

      if (!active || controller.signal.aborted) return;
      const uniqueIds = new Set<number>();
      const filtered = results.filter((item) => {
        if (item.id === currentJobId || uniqueIds.has(item.id)) return false;
        if (
          item.application_deadline &&
          isDeadlineOver(item.application_deadline)
        )
          return false;
        uniqueIds.add(item.id);
        return true;
      });

      setRecommendedJobs(filtered.slice(0, 6));
      setPersonalizedRecommendations(personalized);
      setRecommendationsLoading(false);
    }

    void loadRecommendations();
    return () => {
      active = false;
      controller.abort();
    };
  }, [job, loggedIn]);

  useEffect(() => {
    return () => window.clearTimeout(toastTimer.current);
  }, []);

  const validationErrors = validateApplication(
    expectedSalary,
    coverLetter,
    paymentUnit,
  );
  const visibleFieldError = (field: ApplicationField): string =>
    fieldTouched[field] || submitAttempted ? validationErrors[field] || "" : "";
  const markTouched = (field: ApplicationField): void =>
    setFieldTouched((previous) => ({ ...previous, [field]: true }));

  const deadlineOver = isDeadlineOver(job?.application_deadline);

  // ------------------------------------------
  // ACTIONS
  // ------------------------------------------

  function showToast(message: string): void {
    setToast(message);

    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  }

  function toggleSave(): void {
    if (!job) return;

    const current = readSaved();
    const exists = current.includes(job.id);

    const updated = exists
      ? current.filter((id) => id !== job.id)
      : [...current, job.id];

    writeSaved(updated);
    setSaved(!exists);
    showToast(exists ? "Removed from saved jobs" : "Job saved");
  }

  async function copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Job link copied");
    } catch {
      showToast("Could not copy the link");
    }
  }

  function redirectToLoginForExternalApply(): void {
    navigate("/login", {
      state: {
        from: `/job/${jobId}`,
      },
    });
  }

  function scrollToApply(): void {
    if (!loggedIn) {
      showToast("Please log in first to apply for this job.");
      redirectToLoginForExternalApply();
      return;
    }

    showToast("Complete the application form to apply for this job.");

    document.getElementById("apply-form")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function handleApply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!job || job.external_apply || applying || alreadyApplied) return;

    setApplyError("");
    setApplySuccess("");

    if (deadlineOver) {
      setApplyError("The application deadline for this job has passed.");
      return;
    }

    const token = getAccessToken();

    if (!token) {
      navigate("/login", {
        state: {
          from: `/job/${job.id}`,
        },
      });
      return;
    }

    if (job.resume_required && profileHasResume === false) {
      setApplyError(
        "This job requires a resume. Upload your resume in My Profile before applying.",
      );
      return;
    }

    // Validate all visible fields before calling the application API.
    setSubmitAttempted(true);
    const errors = validateApplication(
      expectedSalary,
      coverLetter,
      paymentUnit,
    );
    const fieldOrder: ApplicationField[] = [
      "expected_salary",
      "expected_salary_type",
      "cover_letter",
    ];
    const firstInvalid = fieldOrder.find((field) => errors[field]);
    if (firstInvalid) {
      // On submit, take the user straight to the first invalid field.
      const element = document.querySelector<
        HTMLInputElement | HTMLTextAreaElement
      >(`[data-application-field="${firstInvalid}"]`);
      element?.focus();
      element?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const trimmedLetter = coverLetter.trim();
    const salary = Number(expectedSalary);

    setApplying(true);

    try {
      const formData = new FormData();

formData.append("job", String(job.id));

formData.append("cover_letter", trimmedLetter);

formData.append(
  "expected_salary",
  expectedSalary.trim() === "" ? "0" : String(salary),
);

formData.append("expected_salary_type", paymentUnit);

const response = await api.post<ApiResponse<ApplicationResponse>>(
  "/applications/apply/",
  formData,
  {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  },
);

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Unable to submit application.",
        );
      }

      setApplySuccess(
        response.data.message || "Application submitted successfully.",
      );
      setAlreadyApplied(true);
      setApplicationStatusError("");

      setExpectedSalary("");
setCoverLetter("");
setPaymentUnit("");
setFieldTouched({});
      setSubmitAttempted(false);
    } catch (error: unknown) {
      setApplyError(getErrorMessage(error));
    } finally {
      setApplying(false);
    }
  }

  // ------------------------------------------
  // LOADING AND ERROR STATES
  // ------------------------------------------

  if (loading) {
    return (
      <div
        className="mx-auto max-w-6xl px-3 py-5 sm:px-5 sm:py-8"
        aria-busy="true"
      >
        <div className="h-5 w-40 animate-pulse rounded bg-line-default" />

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-3 sm:space-y-4">
            <div className="animate-pulse rounded-xl border border-line-default bg-white p-4 sm:p-6">
              <div className="h-6 w-2/3 rounded bg-surface-muted" />
              <div className="mt-3 h-4 w-1/3 rounded bg-surface-muted" />
              <div className="mt-6 space-y-2">
                <div className="h-4 w-3/4 rounded bg-surface-muted" />
                <div className="h-4 w-1/2 rounded bg-surface-muted" />
                <div className="h-4 w-2/3 rounded bg-surface-muted" />
              </div>
              <div className="mt-6 h-10 w-full rounded-lg bg-surface-muted" />
            </div>

            <div className="h-40 animate-pulse rounded-xl border border-line-default bg-white" />
          </div>

          <div className="h-72 animate-pulse rounded-xl border border-line-default bg-white sm:h-96" />
        </div>

        <span role="status" className="sr-only">
          Loading job details...
        </span>
      </div>
    );
  }

  if (loadError || !job) {
    return (
      <div className="mx-auto max-w-3xl px-3 py-10 sm:px-4 sm:py-14">
        <div
          role="alert"
          className="rounded-xl border border-status-danger/20 bg-status-danger-light p-5 text-status-danger sm:p-6"
        >
          <SEO title="Job unavailable" noIndex />
          <h1 className="text-lg font-semibold sm:text-xl">
            Job could not be loaded
          </h1>

          <p className="mt-2 break-words text-sm">
            {loadError || "Job not found."}
          </p>

          <Link
            to="/find-jobs"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-status-danger px-4 py-3 text-sm font-semibold text-white hover:bg-status-danger/90"
          >
            <ArrowLeft size={17} />
            Browse local jobs
          </Link>
        </div>
      </div>
    );
  }

  // ------------------------------------------
  // DERIVED VALUES
  // ------------------------------------------

  const careersUrl = safeCareersUrl(job.external_apply_url);
  const salary = getSalary(job);
  const deadline = deadlineNote(job.application_deadline);

  const benefits = [
    { label: "Food", yes: job.food_provided, icon: Utensils },
    {
      label: "Accommodation",
      yes: job.accommodation_provided,
      icon: BedDouble,
    },
    { label: "Transport", yes: job.transport_provided, icon: Bus },
  ];

  const genderLabel =
    job.gender_preference === "ANY"
      ? "Any"
      : job.gender_preference === "MALE"
        ? "Male"
        : "Female";

  // Label and style of the main Apply button inside the job summary card.
  const applyLabel = applicationStatusLoading
    ? "Checking..."
    : alreadyApplied
      ? "Applied"
      : "Apply now";

  // ------------------------------------------
  // RENDER
  // ------------------------------------------

  return (
    <div className="min-h-screen overflow-x-hidden bg-surface-muted">
      <SEO
        title={`${job.job_title}${job.district_name ? ` in ${job.district_name}` : ""}${salary.period ? ` – ${salary.amount}${salary.period}` : ""}`}
        description={`${job.job_title}${job.district_name ? ` in ${job.district_name}` : job.pincode ? ` in ${job.pincode}` : ""}. ${salary.period ? `Pay: ${salary.amount}${salary.period}. ` : ""}${deadlineOver ? "Applications closed." : "View job requirements and application details."}`.replace(/\s+/g, " ").slice(0, 160)}
        canonicalPath={`/job/${job.id}`}
        noIndex={job.id !== jobId || job.status !== "PUBLISHED" || job.is_active === false || deadlineOver || job.number_of_vacancies <= 0}
        structuredData={job.id === jobId && !deadlineOver ? buildJobStructuredData(job) : undefined}
      />
      <div className="mx-auto max-w-6xl px-3 pb-8 pt-3 sm:px-5 sm:pb-10 sm:pt-5">
        <Link
          to="/find-jobs"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-primary hover:text-brand-dark"
        >
          <ArrowLeft size={17} />
          Back to Find Local Jobs
        </Link>

        <div className="mt-3 grid gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* LEFT COLUMN */}
          <main className="min-w-0 space-y-3 sm:space-y-4">
            {/* JOB SUMMARY CARD (Naukri style: title, company, quick facts, actions) */}
            <section className="min-w-0 rounded-xl border border-line-default bg-white p-4 shadow-ui-card sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {(job.is_featured || job.is_urgent || deadlineOver || (job.status === "PUBLISHED" && job.approved_by != null && Boolean(job.approved_at))) && (
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      <VerifiedJobBadge job={job} />
                      {job.is_featured && (
                        <span className="rounded bg-brand-light px-2 py-0.5 text-[11px] font-semibold text-brand-primary">
                          Featured
                        </span>
                      )}
                      {job.is_urgent && (
                        <span className="inline-flex items-center gap-1 rounded bg-employer-light px-2 py-0.5 text-[11px] font-semibold text-employer-primary">
                          <Zap size={12} /> Urgent hiring
                        </span>
                      )}
                      {deadlineOver && (
                        <span className="rounded bg-status-danger-light px-2 py-0.5 text-[11px] font-semibold text-status-danger">
                          Applications closed
                        </span>
                      )}
                    </div>
                  )}
                  <h1 className="break-words text-lg font-semibold leading-snug text-brand-dark sm:text-xl">
                    {job.job_title}
                  </h1>
                  <p className="mt-1 break-words text-sm font-medium text-content-secondary">
                    {job.company_name || "Company not specified"}
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-line-default bg-surface-page text-lg font-semibold text-brand-primary sm:h-14 sm:w-14 sm:text-xl">
                  {job.job_title.slice(0, 1).toUpperCase()}
                </div>
              </div>

              {/* Quick facts: stacked on phones, inline row on larger screens */}
              <div className="mt-4 flex flex-col gap-2 text-sm text-content-secondary sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-2">
                <div className="flex min-w-0 items-start gap-2">
                  <BriefcaseBusiness
                    size={16}
                    className="mt-0.5 shrink-0 text-content-muted"
                  />
                  <span>{formatDuration(job.job_duration)}</span>
                </div>
                <div className="flex min-w-0 items-start gap-2">
                  <IndianRupee
                    size={16}
                    className="mt-0.5 shrink-0 text-content-muted"
                  />
                  <span className="min-w-0 break-words font-semibold text-brand-dark">
                    {salary.amount}
                    {salary.period && (
                      <span className="font-normal text-content-muted">
                        {salary.period}
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex min-w-0 items-start gap-2">
                  <MapPin
                    size={16}
                    className="mt-0.5 shrink-0 text-content-muted"
                  />
                  <span className="min-w-0 break-words">
                    {job.address || "Location not specified"}
                    {job.pincode ? `, ${job.pincode}` : ""}
                  </span>
                </div>
              </div>

              {/* Meta strip (Naukri's "Posted / Openings / Applicants" line) */}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg bg-surface-page px-3 py-2.5 text-xs text-content-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <Users size={14} className="text-content-muted" />
                  Openings:{" "}
                  <span className="font-semibold text-brand-dark">
                    {job.number_of_vacancies}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={14} className="text-content-muted" />
                  Apply by{" "}
                  <span className="font-semibold text-brand-dark">
                    {formatDate(job.application_deadline)}
                  </span>
                </span>
                <span className={`font-semibold ${deadline.tone}`}>
                  {deadline.text}
                </span>
              </div>

              {/* Actions: normal buttons inside the card, not sticky */}
              <div className="mt-4 flex items-center gap-2 sm:justify-end">
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  aria-label="Copy job link"
                  title="Copy link"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-white text-content-secondary hover:bg-surface-page focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
                >
                  <Link2 size={17} />
                </button>

                <button
                  type="button"
                  onClick={toggleSave}
                  data-first-use-guide="action:save-job"
                  data-first-use-title="Save job"
                  data-first-use-description="Keep this listing in your saved jobs so you can find it again later."
                  aria-pressed={saved}
                  className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary sm:flex-none ${
                    saved
                      ? "border-brand-primary bg-brand-light text-brand-primary"
                      : "border-brand-primary bg-white text-brand-primary hover:bg-brand-light"
                  }`}
                >
                  {saved ? (
                    <BookmarkCheck size={16} />
                  ) : (
                    <Bookmark size={16} />
                  )}
                  {saved ? "Saved" : "Save"}
                </button>

                {job.external_apply ? (
                  careersUrl && !deadlineOver ? (
                    loggedIn ? (
                      <a href={careersUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-center text-sm font-semibold text-white hover:bg-brand-hover sm:flex-none">
                        Apply on Company Website <ArrowRight size={16} />
                      </a>
                    ) : (
                      <button type="button" onClick={redirectToLoginForExternalApply} className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-center text-sm font-semibold text-white hover:bg-brand-hover sm:flex-none">
                        Apply on Company Website <ArrowRight size={16} />
                      </button>
                    )
                  ) : (
                    <button type="button" disabled className="rounded-lg bg-line-default px-3 py-2 text-sm font-semibold text-content-muted">{deadlineOver ? "Closed" : "Website unavailable"}</button>
                  )
                ) : (
                <button
                  type="button"
                  onClick={scrollToApply}
                  data-first-use-guide="action:apply-job"
                  data-first-use-title="Apply for a job"
                  data-first-use-description="Start an application for this job. You can review the details before submitting."
                  disabled={
                    deadlineOver || alreadyApplied || applicationStatusLoading
                  }
                  className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-5 text-sm font-bold transition disabled:cursor-not-allowed sm:min-w-[9rem] sm:flex-none ${
                    deadlineOver
                      ? "bg-line-default text-content-muted"
                      : alreadyApplied
                        ? "bg-status-success-light text-status-success"
                        : applicationStatusLoading
                          ? "bg-line-default text-content-secondary"
                          : "bg-brand-primary text-white hover:bg-brand-hover"
                  }`}
                >
                  {deadlineOver ? "Closed" : applyLabel}
                  {!deadlineOver &&
                    (alreadyApplied ? (
                      <CheckCircle2 size={16} />
                    ) : (
                      <ArrowRight size={16} />
                    ))}
                </button>
                )}
              </div>
            </section>

            {/* JOB HIGHLIGHTS */}
            <Section title="Job highlights and benefits">
              <ul className="space-y-2">
                {[
                  `Working days: ${job.working_days || "Not specified"}`,
                  `Working hours: ${formatTime(job.start_time)} to ${formatTime(
                    job.end_time,
                  )}`,
                  `Job starts ${formatDate(job.job_start_date)} and ends ${formatDate(
                    job.job_end_date,
                  )}`,
                  `${job.number_of_vacancies} ${
                    job.number_of_vacancies === 1 ? "opening" : "openings"
                  } available`,
                ].map((line) => (
                  <li
                    key={line}
                    className="flex gap-2.5 text-body leading-5 text-content-secondary"
                  >
                    <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-content-muted" />
                    <span className="min-w-0 break-words">{line}</span>
                  </li>
                ))}
              </ul>

              {/* Benefits as chips */}
              <div className="mt-4 flex flex-wrap gap-2">
                {benefits.map((benefit) => {
                  const Icon = benefit.icon;
                  return (
                    <span
                      key={benefit.label}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                        benefit.yes
                          ? "border-status-success/20 bg-status-success-light text-status-success"
                          : "border-line-default bg-surface-page text-content-muted"
                      }`}
                    >
                      <Icon size={13} />
                      {benefit.label}
                      {benefit.yes ? (
                        <CheckCircle2 size={13} />
                      ) : (
                        <XCircle size={13} />
                      )}
                    </span>
                  );
                })}
              </div>
              {job.other_benefits?.trim() && (
                <div className="mt-4">
                  <h3 className="mb-2 text-sm font-semibold text-brand-dark">Other Benefits</h3>
                  <TextBlock text={job.other_benefits} />
                </div>
              )}
            </Section>

            {/* JOB DESCRIPTION */}
            <Section title="Job description and requirements">
              <TextBlock text={job.job_description} />

              {job.responsibilities && (
                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-brand-dark">
                    Responsibilities
                  </h3>
                  <div className="mt-2">
                    <TextBlock text={job.responsibilities} />
                  </div>
                </div>
              )}

              {job.requirements && (
                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-brand-dark">
                    Requirements
                  </h3>
                  <div className="mt-2">
                    <TextBlock text={job.requirements} />
                  </div>
                </div>
              )}

              {/* Role details list, like Naukri's Role / Employment Type block */}
              <dl className="mt-5 space-y-2.5 border-t border-line-default pt-4">
                <DetailRow
                  label="Employment type"
                  value={formatDuration(job.job_duration)}
                />
                <DetailRow
                  label="Working days"
                  value={job.working_days || "Not specified"}
                />
                <DetailRow
                  label="Working hours"
                  value={`${formatTime(job.start_time)} to ${formatTime(
                    job.end_time,
                  )}`}
                />
                <DetailRow
                  label="Gender"
                  value={genderLabel}
                />
                <DetailRow
                  label="Age"
                  value={`${job.minimum_age} to ${job.maximum_age} years`}
                />
                <DetailRow
                  label="Resume"
                  value={job.resume_required ? "Required" : "Not required"}
                />
              </dl>
            </Section>

            {/* ABOUT COMPANY */}
            <Section title="About the employer">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line-default bg-surface-page text-content-muted">
                  <Building2 size={20} />
                </div>
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-brand-dark">
                    {job.company_name || "Company not provided"}
                  </p>
                  <p className="mt-1 flex items-start gap-1.5 break-words text-sm text-content-secondary">
                    <MapPin
                      size={14}
                      className="mt-1 shrink-0 text-content-muted"
                    />
                    <span className="min-w-0">
                      {job.address || "Address not provided"}
                      {job.pincode ? `, ${job.pincode}` : ""}
                    </span>
                  </p>
                </div>
              </div>
            </Section>
          </main>

          {/* RIGHT COLUMN: apply form, similar jobs, safety note (stacks below on mobile) */}
          <aside className="min-w-0 space-y-3 sm:space-y-4">
            {deadlineOver ? (
              <section
                id="apply-form"
                className="scroll-mt-20 rounded-xl border border-status-danger/20 bg-status-danger-light p-5 shadow-ui-card"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-status-danger-light text-status-danger">
                  <AlertCircle size={23} />
                </div>

                <h2 className="mt-4 text-lg font-semibold text-status-danger">
                  Application deadline has passed
                </h2>

                <p className="mt-3 text-body leading-5 text-status-danger">
                  Applications for this job closed on{" "}
                  <strong>{formatDate(job.application_deadline)}</strong>. You
                  can no longer apply for this job.
                </p>

                <Link
                  to="/find-jobs"
                  className="mt-5 block rounded-lg bg-status-danger px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-status-danger/90"
                >
                  Browse other local jobs
                </Link>
              </section>
            ) : job.external_apply ? (
              <section id="apply-form" className="rounded-xl border border-line-default bg-white p-5 shadow-ui-card">
                <h2 className="text-base font-semibold text-brand-dark">Apply on Company Website</h2>
                <p className="mt-2 text-sm text-content-secondary">This employer accepts applications directly on its careers website. Applications submitted there are not tracked in My Applications.</p>
                {careersUrl ? (
                  loggedIn ? (
                    <a href={careersUrl} target="_blank" rel="noopener noreferrer" className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white hover:bg-brand-hover">Apply on Company Website <ArrowRight size={16} /></a>
                  ) : (
                    <button type="button" onClick={redirectToLoginForExternalApply} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white hover:bg-brand-hover">Apply on Company Website <ArrowRight size={16} /></button>
                  )
                ) : <p role="alert" className="mt-3 text-sm text-status-danger">The company website link is unavailable or invalid.</p>}
              </section>
            ) : applySuccess || alreadyApplied ? (
              <section
                id="apply-form"
                role="status"
                className="scroll-mt-20 rounded-xl border border-status-success/20 bg-status-success-light p-5 shadow-ui-card"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-status-success-light text-status-success">
                  <CheckCircle2 size={24} />
                </div>

                <h2 className="mt-4 text-lg font-semibold text-status-success">
                  {alreadyApplied
                    ? "Application submitted"
                    : ""}
                </h2>

                <p className="mt-2 text-body leading-5 text-status-success">
                  {applySuccess ||
                    "Your application for this job is already on record. You can track its status from My Applications."}
                </p>

                <div className="mt-5 space-y-2">
                  <Link
                    to="/worker/applications"
                    className="block rounded-lg bg-brand-primary px-4 py-3 text-center text-sm font-semibold text-white hover:bg-brand-hover"
                  >
                    View my applications
                  </Link>

                  <Link
                    to="/find-jobs"
                    className="block rounded-lg border border-status-success/20 bg-white px-4 py-3 text-center text-sm font-semibold text-status-success hover:bg-status-success-light"
                  >
                    Find more local jobs
                  </Link>
                </div>
              </section>
            ) : (
              <>
                {applicationStatusError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-status-warning/20 bg-status-warning-light p-3 text-sm text-status-warning sm:p-4"
                  >
                    <p className="break-words">
                      We couldn’t check whether you already applied:{" "}
                      {applicationStatusError}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setApplicationStatusRetry((retry) => retry + 1)
                      }
                      className="mt-2 font-semibold underline"
                    >
                      Try again
                    </button>
                  </div>
                )}
                <form
                  id="apply-form"
                  onSubmit={handleApply}
                  noValidate
                  className="scroll-mt-20 min-w-0 rounded-xl border border-line-default bg-white p-4 shadow-ui-card sm:p-5"
                >
                  <h2 className="text-base font-semibold text-brand-dark">
                    Apply for this job
                  </h2>

                  <p
                    className={`mt-2 flex items-start gap-2 text-sm font-medium ${deadline.tone}`}
                  >
                    <CalendarDays size={16} className="mt-0.5 shrink-0" />
                    <span className="min-w-0">
                      {deadline.text} · by {formatDate(job.application_deadline)}
                    </span>
                  </p>

                  {job.resume_required && (
                    <div className="mt-4 rounded-lg border border-status-warning/20 bg-status-warning-light p-3 text-body leading-5 text-status-warning sm:p-4">
                      <p className="font-semibold">A resume is required to apply.</p>
                      <p className="mt-1">
                        {loggedIn
                          ? profileHasResume === true
                            ? "Your resume saved in My Profile will be included with your application."
                            : profileHasResume === false
                              ? "Upload a resume to My Profile before submitting your application."
                              : profileLoadError
                                ? "We could not verify your saved resume. Please check My Profile before applying."
                                : "Checking your profile for a saved resume..."
                          : "Log in and upload a resume to My Profile before applying."}
                      </p>
                      {loggedIn &&
                        (profileHasResume === false || profileLoadError) && (
                          <Link
                            to="/profile"
                            className="mt-2 inline-flex font-semibold text-status-warning underline"
                          >
                            Go to My Profile to upload a resume
                          </Link>
                        )}
                    </div>
                  )}

                  {!loggedIn && (
                    <div className="mt-4 rounded-lg bg-brand-light p-3 text-sm text-brand-dark">
                      You will be asked to log in when you submit. You will come
                      back to this job afterwards.
                    </div>
                  )}

                  {applyError && (
                    <div
                      role="alert"
                      className="mt-4 break-words rounded-lg border border-status-danger/20 bg-status-danger-light p-3 text-sm text-status-danger"
                    >
                      {applyError}
                    </div>
                  )}

                  {profileLoadError && loggedIn && (
                    <p className="mt-4 rounded-lg bg-status-warning-light p-3 text-sm text-status-warning">
                      We couldn’t load your saved profile. Please check your
                      profile before applying.
                      <Link
                        to="/profile"
                        className="ml-1 font-semibold underline"
                      >
                        Open My Profile
                      </Link>
                    </p>
                  )}

                  <p className="mt-3 rounded-lg bg-brand-light p-3 text-xs leading-5 text-brand-dark">
                    Your profile name, skills and location are visible to the
                    job poster. Your email and mobile number become visible
                    only after you are hired.
                  </p>

                  <label className="mt-3 block text-xs font-semibold text-content-secondary">
                    Expected payment amount (₹)
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      data-application-field="expected_salary"
                      aria-invalid={Boolean(visibleFieldError("expected_salary"))}
                      aria-describedby={
                        visibleFieldError("expected_salary")
                          ? "application-expected_salary-error"
                          : undefined
                      }
                      onBlur={() => markTouched("expected_salary")}
                      value={expectedSalary}
                      onChange={(event) => {
                        const value = event.target.value;
                        if (value === "" || /^\d*(?:\.\d{0,2})?$/.test(value))
                          setExpectedSalary(value);
                      }}
                      disabled={applying}
                      placeholder="Example: 800"
                      className={inputClass(
                        Boolean(visibleFieldError("expected_salary")),
                      )}
                    />
                    {visibleFieldError("expected_salary") && (
                      <span
                        id="application-expected_salary-error"
                        role="alert"
                        className="mt-1 block text-[11px] font-medium text-status-danger"
                      >
                        {visibleFieldError("expected_salary")}
                      </span>
                    )}
                  </label>

                  <label className="mt-3 block text-xs font-semibold text-content-secondary">
                    Payment unit
                    <select data-application-field="expected_salary_type" value={paymentUnit} onChange={(event) => setPaymentUnit(event.target.value as PaymentUnit)} onBlur={() => markTouched("expected_salary_type")} disabled={applying} aria-invalid={Boolean(visibleFieldError("expected_salary_type"))} className={inputClass(Boolean(visibleFieldError("expected_salary_type")))}>
                      <option value="">Select payment unit</option>
                      <option value="HOURLY">Hourly</option>
                      <option value="DAILY">Daily</option>
                      <option value="MONTHLY">Monthly</option>
                      <option value="YEARLY">Yearly</option>
                    </select>
                    {visibleFieldError("expected_salary_type") && <span role="alert" className="mt-1 block text-xs text-status-danger">{visibleFieldError("expected_salary_type")}</span>}
                  </label>

                  <label className="mt-3 block text-xs font-semibold text-content-secondary">
                    Cover letter
                    <span className="ml-1 font-normal text-content-muted">
                      (optional)
                    </span>
                    <textarea
                      data-application-field="cover_letter"
                      aria-invalid={Boolean(visibleFieldError("cover_letter"))}
                      aria-describedby={
                        visibleFieldError("cover_letter")
                          ? "application-cover_letter-error"
                          : undefined
                      }
                      onBlur={() => markTouched("cover_letter")}
                      value={coverLetter}
                      onChange={(event) => setCoverLetter(event.target.value)}
                      disabled={applying}
                      rows={4}
                      placeholder="Briefly explain why you are suitable for this job."
                      className={inputClass(
                        Boolean(visibleFieldError("cover_letter")),
                        "resize-y",
                      )}
                    />
                    {visibleFieldError("cover_letter") && (
                      <span
                        id="application-cover_letter-error"
                        role="alert"
                        className="mt-1 block text-[11px] font-medium text-status-danger"
                      >
                        {visibleFieldError("cover_letter")}
                      </span>
                    )}
                  </label>

                  <p className="mt-2 flex flex-wrap justify-between gap-x-2 gap-y-1 text-xs text-content-muted">
                    <span>If you write one, use at least 20 characters.</span>
                    <NumericValue>{coverLetter.trim().length}</NumericValue>
                  </p>

                  <p className="mt-4 text-xs text-content-secondary">Manage your introduction video in <Link to="/profile" className="font-semibold text-brand-primary underline">My Profile</Link>.</p>

                  <button
                    type="submit"
                    data-first-use-guide="action:submit-application"
                    data-first-use-title="Submit your application"
                    data-first-use-description="Complete the requested details and submit them to the contractor for review."
                    disabled={applying}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Send size={18} />
                    {applying
                      ? "Submitting..."
                      : loggedIn
                        ? "Submit application"
                        : "Login to apply"}
                  </button>
                </form>
              </>
            )}

            {/* SIMILAR JOBS (Naukri shows these in the side column) */}
            <section
              className="min-w-0 rounded-xl border border-line-default bg-white p-4 shadow-ui-card sm:p-5"
              aria-labelledby="recommended-jobs-heading"
            >
              <h2
                id="recommended-jobs-heading"
                className="text-base font-semibold text-brand-dark"
              >
                {personalizedRecommendations
                  ? "Job opportunities matched to your skills"
                  : "More job opportunities"}
              </h2>

              {recommendationsLoading ? (
                <div className="mt-3 space-y-3" aria-busy="true">
                  {[1, 2, 3].map((index) => (
                    <div
                      key={index}
                      className="animate-pulse rounded-lg border border-line-default p-3"
                    >
                      <div className="h-4 w-2/3 rounded bg-surface-muted" />
                      <div className="mt-3 h-3 w-1/2 rounded bg-surface-muted" />
                      <div className="mt-3 h-3 w-3/4 rounded bg-surface-muted" />
                    </div>
                  ))}
                </div>
              ) : recommendedJobs.length > 0 ? (
                <div className="mt-3 space-y-3">
                  {recommendedJobs.map((item) => {
                    const itemSalary = getSalary(item);
                    return (
                      <Link
                        key={item.id}
                        to={`/job/${item.id}`}
                        className="group block min-w-0 rounded-lg border border-line-default bg-white p-3 transition hover:border-brand-primary/40 hover:shadow-ui-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="line-clamp-2 min-w-0 break-words text-sm font-semibold leading-5 text-brand-dark group-hover:text-brand-primary">
                            {item.job_title}
                          </h3>
                          {item.is_urgent && (
                            <span className="shrink-0 rounded bg-employer-light px-1.5 py-0.5 text-[10px] font-semibold text-employer-primary">
                              Urgent
                            </span>
                          )}
                        </div>

                        <VerifiedJobBadge job={item} />
                        <p className="mt-1 text-xs text-content-muted">
                          {formatDuration(item.job_duration)}
                          {item.experience_level_name
                            ? ` · ${item.experience_level_name}`
                            : ""}
                        </p>

                        <p className="mt-2 flex min-w-0 items-start gap-1.5 text-xs text-content-secondary">
                          <MapPin
                            size={13}
                            className="mt-0.5 shrink-0 text-content-muted"
                          />
                          <span className="line-clamp-2 min-w-0 break-words">
                            {item.address || "Location not specified"}
                            {item.pincode ? `, ${item.pincode}` : ""}
                          </span>
                        </p>

                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-line-default pt-2 text-xs">
                          <span className="min-w-0 truncate font-semibold text-brand-dark">
                            {itemSalary.amount}
                            {itemSalary.period && (
                              <span className="font-normal text-content-muted">
                                {itemSalary.period}
                              </span>
                            )}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-primary">
                            View <ArrowRight size={13} />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-sm text-content-muted">
                  No other published jobs are available right now. Browse all
                  jobs to check again.
                </p>
              )}

              <Link
                to="/find-jobs"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:text-brand-dark hover:underline"
              >
                View all local jobs <ArrowRight size={14} />
              </Link>
            </section>

            <section className="rounded-xl border border-status-warning/20 bg-status-warning-light p-4 sm:p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-status-warning">
                <ShieldAlert size={18} className="shrink-0" />
                Stay safe
              </p>

              <p className="mt-2 text-xs leading-5 text-status-warning/80">
                Never pay money to get a job. If this post asks you for
                payment, do not apply and report it to us.
              </p>
            </section>
          </aside>
        </div>
      </div>

      {/* TOAST */}
      {toast && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4"
        >
          <div className="max-w-full rounded-full bg-brand-dark px-4 py-2.5 text-center text-sm font-semibold text-white shadow-lg sm:px-5">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
