import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { Link, useSearchParams } from "react-router";
import axios from "axios";
import { MapContainer, TileLayer, Circle, CircleMarker, Marker, Tooltip, Popup, useMap } from "react-leaflet";
import { latLng, divIcon } from "leaflet";
import "leaflet/dist/leaflet.css";

import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  FileText,
  Filter,
  History,
  IndianRupee,
  Link2,
  List,
  Map as MapIcon,
  MapPin,
  Megaphone,
  RefreshCw,
  Search,
  Star,
  ShieldAlert,
  SlidersHorizontal,
  UserRound,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

import api from "../../services/api";
import applicationsService from "../../services/applicationsService";
import jobService, { type DropdownOption } from "../../services/jobService";
import { hasValidAccessToken } from "../../services/session";
import NumericValue from "../../components/common/NumericValue";
import SEO from "../../components/common/SEO";

// ==========================================
// SETTINGS YOU CAN EDIT
// ==========================================

// Jobs shown on each page.
const PAGE_SIZE = 10;

// Email shown on the "Advertise with us" ad. Replace with your own.
const ADVERTISE_EMAIL = "ads@yourdomain.com";

// How many options a long filter list (category, location) shows before
// the "Show more" button.
const FILTER_LIST_LIMIT = 6;

// "Pay per day" filter choices (₹ per day).
const MIN_PAY_OPTIONS = [300, 500, 800, 1000, 1500];

// "Openings" filter choices (minimum vacancies).
const OPENING_OPTIONS = [2, 5, 10];

// Search radius choices (km) for "Use my location".
const RADIUS_OPTIONS = [5, 10, 25, 50, 100];

// ==========================================
// ADVERTISEMENTS
// ==========================================
// These show in the right column on large screens and between job cards on
// smaller screens. To run a real advertiser's ad, add an item with imageUrl
// (a banner image) and href (where the click goes), and set external: true.
// Without imageUrl the ad is drawn as a card with text.

interface AdItem {
  id: string;
  sponsor: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  external?: boolean;
  imageUrl?: string;
  icon: LucideIcon;
  theme: "orange" | "navy" | "blue";
}

const ADS: AdItem[] = [
  {
    id: "post-job",
    sponsor: "OneDayWork",
    title: "Need workers today?",
    text: "Post a job in a few minutes and reach people near you.",
    cta: "Post a job",
    href: "/contractor/post-job",
    icon: BriefcaseBusiness,
    theme: "orange",
  },
  {
    id: "your-ad",
    sponsor: "Advertise",
    title: "Your business here",
    text: "Reach job seekers in your city. Write to us to place your ad.",
    cta: "Advertise with us",
    href: `mailto:${ADVERTISE_EMAIL}`,
    external: true,
    icon: Megaphone,
    theme: "navy",
  },
  {
    id: "profile",
    sponsor: "OneDayWork",
    title: "Get hired faster",
    text: "A complete profile helps employers trust your application.",
    cta: "Update profile",
    href: "/profile",
    icon: UserRound,
    theme: "blue",
  },
];

const adThemes: Record<
  AdItem["theme"],
  { accent: string; iconBox: string; button: string }
> = {
  orange: {
    accent: "border-l-employer-primary",
    iconBox: "bg-employer-light text-employer-primary",
    button: "bg-employer-primary text-white hover:bg-employer-dark",
  },
  navy: {
    accent: "border-l-brand-dark",
    iconBox: "bg-surface-muted text-brand-dark",
    button: "bg-brand-dark text-white hover:bg-brand-hover",
  },
  blue: {
    accent: "border-l-brand-primary",
    iconBox: "bg-brand-light text-brand-primary",
    button: "bg-brand-primary text-white hover:bg-brand-hover",
  },
};

// ==========================================
// TYPES
// ==========================================

type JobDuration = "ONE_DAY" | "SHORT_TERM" | "PART_TIME" | "FULL_TIME";

interface Job {
  id: number;
  job_title: string;
  job_description: string;
  job_duration: JobDuration | string;
  job_category?: number | null;
  experience_level: number | null;
  experience_level_name?: string | null;

  address: string;
  pincode: string;

  salary_type: string;
  minimum_salary: string | number | null;
  maximum_salary: string | number | null;
  daily_wage: string | number | null;
  hourly_wage?: string | number | null;
  start_time?: string;
  end_time?: string;
  distance_km?: number;
  job_latitude?: number | string | null;
  job_longitude?: number | string | null;
  district_name?: string;
  state_name?: string;
  external_apply?: boolean;

  number_of_vacancies: number;
  resume_required: boolean;

  application_deadline?: string;
  job_start_date?: string;
  job_end_date?: string;

  status?: string;
  approved_by?: number | null;
  approved_at?: string | null;
  is_featured: boolean;
  is_urgent: boolean;

  created_at?: string;

  // Number of people who have applied (sent by the backend).
  applied_count?: number | string | null;
}

interface JobsResponse {
  success: boolean;
  message?: string;
  count?: number;
  total_pages?: number;
  data: Job[];
}

interface CategoryOption {
  id: number;
  name: string;
}

type SortOption = "DISTANCE" | "LATEST" | "TITLE" | "SALARY" | "DEADLINE" | "OPENINGS";
type PostedFilter = "ANY" | "1" | "3" | "7";
type StartFilter = "ANY" | "3" | "7" | "30";

// ==========================================
// CONSTANTS
// ==========================================

const SAVED_KEY = "oneday:saved-jobs";
const RECENT_KEY = "oneday:recent-job-searches";

const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

const durationOptions: { value: JobDuration; label: string }[] = [
  { value: "ONE_DAY", label: "One day" },
  { value: "SHORT_TERM", label: "Short term" },
  { value: "PART_TIME", label: "Part time" },
  { value: "FULL_TIME", label: "Full time" },
];

const postedOptions: { value: PostedFilter; label: string }[] = [
  { value: "ANY", label: "Any time" },
  { value: "1", label: "Last 24 hours" },
  { value: "3", label: "Last 3 days" },
  { value: "7", label: "Last 7 days" },
];

const startOptions: { value: StartFilter; label: string }[] = [
  { value: "ANY", label: "Any time" },
  { value: "3", label: "Within 3 days" },
  { value: "7", label: "Within 7 days" },
  { value: "30", label: "Within 30 days" },
];

// ==========================================
// HELPERS
// ==========================================

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; detail?: string }
      | undefined;

    if (typeof data?.message === "string") return data.message;
    if (typeof data?.detail === "string") return data.detail;

    if (!error.response) {
      return "Unable to connect to the server. Please try again.";
    }
  }

  return error instanceof Error ? error.message : "Unable to load jobs.";
}

// Returns how many people applied, or null when the API did not send a count
// (so we never show a wrong "0 applicants").
function getApplicantCount(job: Job): number | null {
  const raw = job.applied_count;

  if (raw === null || raw === undefined || raw === "") return null;

  const count = Number(raw);

  return Number.isFinite(count) && count >= 0 ? Math.floor(count) : null;
}

function formatMoney(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount) || amount <= 0) return "";

  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function formatSalary(job: Job): { amount: string; period: string } {
  if (job.salary_type === "HOURLY") {
    const amount = formatMoney(job.hourly_wage);
    return amount ? { amount, period: "per hour" } : { amount: "Not specified", period: "" };
  }
  if (job.salary_type === "DAILY") {
    const amount = formatMoney(job.daily_wage);

    return amount
      ? { amount, period: "per day" }
      : { amount: "Not specified", period: "" };
  }

  if (job.salary_type === "NEGOTIABLE") {
    return { amount: "Negotiable", period: "" };
  }

  const minimum = formatMoney(job.minimum_salary);
  const maximum = formatMoney(job.maximum_salary);

  const period =
    job.salary_type === "MONTHLY"
      ? "per month"
      : job.salary_type === "YEARLY"
        ? "per year"
        : "";

  if (minimum && maximum) return { amount: `${minimum} – ${maximum}`, period };
  if (minimum || maximum) return { amount: minimum || maximum, period };

  return { amount: "Not specified", period: "" };
}

function salaryValue(job: Job): number {
  if (job.salary_type === "HOURLY") return Number(job.hourly_wage) || 0;
  if (job.salary_type === "DAILY") return Number(job.daily_wage) || 0;

  return Number(job.maximum_salary) || Number(job.minimum_salary) || 0;
}

// Pay converted to ₹ per day so daily, monthly and yearly jobs can be
// compared with one "Pay per day" filter. Negotiable jobs return 0.
function dailyEquivalent(job: Job): number {
  if (job.salary_type === "HOURLY") {
    const minutes = (value?: string) => {
      if (!value) return NaN;
      const [h, m] = value.split(":").map(Number);
      return h * 60 + m;
    };
    const hours = (minutes(job.end_time) - minutes(job.start_time)) / 60;
    return Number.isFinite(hours) && hours > 0 ? salaryValue(job) * hours : 0;
  }
  if (job.salary_type === "DAILY") return Number(job.daily_wage) || 0;
  if (job.salary_type === "MONTHLY") return Math.round(salaryValue(job) / 30);
  if (job.salary_type === "YEARLY") return Math.round(salaryValue(job) / 365);

  return 0;
}

function salaryTypeLabel(value: string): string {
  const labels: Record<string, string> = {
    HOURLY: "Hourly wage",
    DAILY: "Daily wage",
    MONTHLY: "Monthly salary",
    YEARLY: "Yearly salary",
    NEGOTIABLE: "Negotiable",
  };

  return labels[value] || value.replace(/_/g, " ").toLowerCase();
}

function formatDuration(value: string): string {
  const labels: Record<string, string> = {
    ONE_DAY: "One day",
    SHORT_TERM: "Short term",
    PART_TIME: "Part time",
    FULL_TIME: "Full time",
  };

  return labels[value] || value.replace(/_/g, " ");
}

function parseDate(value?: string): Date | null {
  if (!value) return null;

  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value?: string): string {
  const date = parseDate(value);

  if (!date) return "Not specified";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function isDeadlineExpired(deadline?: string): boolean {
  if (!deadline) return false;

  const lastMoment = new Date(`${deadline.slice(0, 10)}T23:59:59`);

  return !Number.isNaN(lastMoment.getTime()) && lastMoment.getTime() < Date.now();
}

// Open for applications and closing within 3 days.
function isClosingSoon(deadline?: string): boolean {
  if (!deadline || isDeadlineExpired(deadline)) return false;

  const time = new Date(`${deadline.slice(0, 10)}T23:59:59`).getTime();

  if (Number.isNaN(time)) return false;

  return Math.ceil((time - Date.now()) / 86_400_000) <= 3;
}

// Used by "Closing soon" sorting: open jobs first, then no deadline / closed.
function deadlineSortValue(job: Job): number {
  if (!job.application_deadline || isDeadlineExpired(job.application_deadline)) {
    return Number.MAX_SAFE_INTEGER;
  }

  const time = new Date(`${job.application_deadline.slice(0, 10)}T23:59:59`).getTime();

  return Number.isNaN(time) ? Number.MAX_SAFE_INTEGER : time;
}

// Job starts today or within the next `days` days.
function startsWithinDays(job: Job, days: number): boolean {
  const start = parseDate(job.job_start_date);

  if (!start) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const difference = (start.getTime() - today.getTime()) / 86_400_000;

  return difference >= 0 && difference <= days;
}

function deadlineLabel(deadline?: string): { text: string; tone: string } {
  if (!deadline) {
    return { text: "Open until filled", tone: "text-content-muted" };
  }

  if (isDeadlineExpired(deadline)) {
    return { text: "Applications closed", tone: "text-status-danger" };
  }

  const time = new Date(`${deadline.slice(0, 10)}T23:59:59`).getTime();
  const daysLeft = Math.ceil((time - Date.now()) / 86_400_000);

  if (daysLeft <= 1) return { text: "Last day to apply", tone: "text-status-danger" };

  if (daysLeft <= 3) {
    return { text: `${daysLeft} days left to apply`, tone: "text-employer-primary" };
  }

  return { text: `Apply by ${formatDate(deadline)}`, tone: "text-content-muted" };
}

function timeAgo(value?: string): string {
  const date = parseDate(value);

  if (!date) return "";

  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;

  return formatDate(value);
}

function isEarlyApplicant(value?: string): boolean {
  const date = parseDate(value);

  return date !== null && Date.now() - date.getTime() < 2 * 86_400_000;
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);

    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Browser storage may be unavailable.
  }
}

function toggleValue<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (_match, space: string, letter: string) =>
      space + letter.toUpperCase(),
    );
}

// "Rui B.O, SATARA, MAHARASHTRA, 415501" -> "Satara"
function extractPlace(address?: string): string | null {
  if (!address) return null;

  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part && !/^\d{6}$/.test(part));

  if (parts.length === 0) return null;

  const place = parts.length >= 3 ? parts[parts.length - 2] : parts[0];

  return toTitleCase(place);
}

function countBy(
  values: Array<string | null>,
): Array<{ label: string; count: number }> {
  const map = new Map<string, { label: string; count: number }>();

  values.forEach((value) => {
    if (!value) return;

    const key = value.toLowerCase();
    const existing = map.get(key);

    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, { label: value, count: 1 });
    }
  });

  return [...map.values()].sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label),
  );
}

// 1 2 3 4 5 … 12   |   1 … 4 5 6 … 12   |   1 … 8 9 10 11 12
function getPageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  if (current <= 4) return [1, 2, 3, 4, 5, "…", total];

  if (current >= total - 3) {
    return [1, "…", total - 4, total - 3, total - 2, total - 1, total];
  }

  return [1, "…", current - 1, current, current + 1, "…", total];
}

// ==========================================
// SMALL COMPONENTS
// ==========================================

function FilterGroup({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="py-3.5 first:pt-0 last:pb-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left text-[13px] font-semibold text-content-primary"
      >
        {title}

        <ChevronDown
          size={16}
          className={`shrink-0 text-content-muted transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && <div className="mt-2.5">{children}</div>}
    </div>
  );
}

function CheckRow({
  label,
  count,
  checked,
  onChange,
}: {
  label: ReactNode;
  count?: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1.5 text-[13px] text-content-secondary hover:bg-surface-page">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 shrink-0 accent-brand-primary"
      />

      <span className="min-w-0 flex-1">{label}</span>

      {count !== undefined && (
        <span className="shrink-0 text-xs text-content-muted">
          <NumericValue>{count}</NumericValue>
        </span>
      )}
    </label>
  );
}

function RadioRow({
  name,
  label,
  checked,
  onChange,
}: {
  name: string;
  label: ReactNode;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1.5 text-[13px] text-content-secondary hover:bg-surface-page">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 shrink-0 accent-brand-primary"
      />
      <span className="min-w-0 flex-1">{label}</span>
    </label>
  );
}

// Shows the first few rows of a long filter list with a "Show more" button.
function LimitedList<T>({
  items,
  limit,
  render,
}: {
  items: T[];
  limit: number;
  render: (item: T) => ReactNode;
}) {
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");
  const matching = items.filter((item) => {
    const option = item as { name?: string; label?: string };
    return (option.name || option.label || "").toLowerCase().includes(query.trim().toLowerCase());
  });
  const visible = showAll || query.trim() ? matching : matching.slice(0, limit);

  return (
    <div className="space-y-0.5">
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
        placeholder="Search options" aria-label="Search filter options"
        className="mb-2 h-9 w-full rounded-lg border border-line-default px-3 text-[13px] outline-none focus:border-brand-primary" />
      {matching.length === 0 && <p className="px-1 py-2 text-xs text-content-muted">No matching options</p>}
      {visible.map((item, index) => (
        <Fragment key={index}>{render(item)}</Fragment>
      ))}

      {!query.trim() && items.length > limit && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="px-1 pt-1.5 text-xs font-semibold text-brand-primary hover:underline"
        >
          {showAll ? "Show less" : `Show ${items.length - limit} more`}
        </button>
      )}
    </div>
  );
}

function VerifiedJobBadge({ job }: { job: Job }) {
  if (job.status !== "PUBLISHED" || job.approved_by == null || !job.approved_at) return null;

  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
      <CheckCircle2 size={13} aria-hidden="true" />
      Verified
    </span>
  );
}

// "12 applicants" / "1 applicant" / "Be the first to apply"
function ApplicantsText({ count }: { count: number }) {
  if (count === 0) return <>Be the first to apply</>;

  return (
    <>
      <NumericValue>{count}</NumericValue> applicant{count === 1 ? "" : "s"}
    </>
  );
}

function AdCard({ ad, compact = false }: { ad: AdItem; compact?: boolean }) {
  const theme = adThemes[ad.theme];
  const Icon = ad.icon;

  const linkProps = ad.external
    ? {
        href: ad.href,
        target: "_blank" as const,
        rel: "noopener noreferrer sponsored",
      }
    : null;

  const label = (
    <span
      className={`absolute right-3 top-3 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        ad.imageUrl ? "bg-black/50 text-white" : "bg-surface-muted text-content-muted"
      }`}
    >
      Ad
    </span>
  );

  // image ad
  if (ad.imageUrl) {
    const image = (
      <img
        src={ad.imageUrl}
        alt={ad.title}
        loading="lazy"
        className="h-full w-full object-cover"
      />
    );

    return (
      <div className="relative overflow-hidden rounded-xl border border-line-default bg-white">
        {label}

        {linkProps ? (
          <a {...linkProps} className="block">
            {image}
          </a>
        ) : (
          <Link to={ad.href} className="block">
            {image}
          </Link>
        )}
      </div>
    );
  }

  // text ad
  const button = `inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${theme.button}`;

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-l-4 border-line-default bg-white p-4 shadow-sm ${theme.accent} ${
        compact
          ? "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
          : "flex flex-col gap-3"
      }`}
    >
      {label}

      <div className="flex min-w-0 items-start gap-3 pr-8 sm:items-center sm:pr-0">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${theme.iconBox}`}
        >
          <Icon size={20} />
        </span>

        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-content-muted">
            {ad.sponsor}
          </p>
          <h3 className="mt-0.5 text-[14px] font-semibold leading-snug text-content-primary">
            {ad.title}
          </h3>
          <p className="mt-1 text-[12px] leading-5 text-content-secondary">{ad.text}</p>
        </div>
      </div>

      {linkProps ? (
        <a
          {...linkProps}
          className={`${button} ${compact ? "sm:shrink-0" : "self-start"}`}
        >
          {ad.cta}
          <ArrowRight size={15} />
        </a>
      ) : (
        <Link
          to={ad.href}
          className={`${button} ${compact ? "sm:shrink-0" : "self-start"}`}
        >
          {ad.cta}
          <ArrowRight size={15} />
        </Link>
      )}
    </div>
  );
}

// Compact one-line description with accessible More / Less controls.
// Measures actual text overflow so the button only appears when needed.
function ExpandableJobDescription({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const descriptionRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const element = descriptionRef.current;
    if (!element || expanded) return;

    const measure = () => {
      setOverflowing(element.scrollHeight > element.clientHeight + 2);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  if (!text?.trim()) return null;

  return (
    <div className={`mt-1.5 min-w-0 ${expanded ? "" : "flex items-start gap-1.5 sm:block"}`}>
      <p
        ref={descriptionRef}
        className={`min-w-0 flex-1 break-words text-[12px] leading-4 text-content-secondary ${
          expanded ? "whitespace-pre-line" : "line-clamp-1"
        }`}
      >
        {text}
      </p>
      {(overflowing || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold sm:mt-0.5 text-brand-hover hover:text-brand-dark hover:underline focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
        >
          {expanded ? "Less" : "More"}
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={`transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </button>
      )}
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const base =
    "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm font-semibold transition";

  return (
    <nav
      aria-label="Job pages"
      className="mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
    >
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        className={`${base} gap-1 border-line-default bg-white text-content-secondary hover:bg-surface-page disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <ChevronLeft size={16} />
        <span className="hidden sm:inline">Prev</span>
      </button>

      {getPageNumbers(page, totalPages).map((item, index) =>
        item === "…" ? (
          <span key={`dots-${index}`} className="px-1 text-content-muted">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-current={item === page ? "page" : undefined}
            aria-label={`Page ${item}`}
            className={`${base} ${
              item === page
                ? "border-brand-primary bg-brand-primary text-white"
                : "border-line-default bg-white text-content-secondary hover:bg-surface-page"
            }`}
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page === totalPages}
        className={`${base} gap-1 border-line-default bg-white text-content-secondary hover:bg-surface-page disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <span className="hidden sm:inline">Next</span>
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

// ==========================================
// JOB DETAILS (quick view)
// ==========================================

interface JobDetailProps {
  job: Job;
  saved: boolean;
  applied: boolean;
  applicationStatusLoading: boolean;
  onToggleSave: () => void;
  onCopyLink: () => void;
  onClose: () => void;
}

function JobDetail({
  job,
  saved,
  applied,
  applicationStatusLoading,
  onToggleSave,
  onCopyLink,
  onClose,
}: JobDetailProps) {
  const salary = formatSalary(job);
  const deadline = deadlineLabel(job.application_deadline);
  const closed = isDeadlineExpired(job.application_deadline);
  const applicantCount = getApplicantCount(job);

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b border-line-default bg-white p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-h-[28px] flex-wrap items-center gap-2">
            <VerifiedJobBadge job={job} />
            {job.is_urgent && (
              <span className="inline-flex items-center gap-1 rounded-full bg-employer-light px-2.5 py-1 text-xs font-semibold text-employer-dark">
                <Zap size={12} />
                Urgent hiring
              </span>
            )}

            {job.is_featured && (
              <span className="rounded-full bg-brand-light px-2.5 py-1 text-xs font-semibold text-brand-hover">
                Featured
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close job details"
            className="-mr-1 -mt-1 shrink-0 rounded-full p-2 text-content-muted hover:bg-surface-muted"
          >
            <X size={20} />
          </button>
        </div>

        <h2 className="mt-2 text-base font-semibold leading-6 text-content-primary sm:text-lg">
          {job.job_title}
        </h2>

        <p className="mt-1.5 flex items-start gap-2 text-[13px] text-content-secondary">
          <MapPin size={16} className="mt-0.5 shrink-0 text-content-muted" />

          <span className="min-w-0 break-words">
            {job.address || "Location not specified"}
            {job.pincode ? `, ${job.pincode}` : ""}
            {typeof job.distance_km === "number" && <span className="ml-2 font-semibold text-brand-hover">{job.distance_km.toFixed(2)} km away</span>}
          </span>
        </p>

        <div className="mt-3.5 rounded-lg border border-line-default bg-surface-page px-3.5 py-2.5 text-content-primary">
          <p className="text-[11px] font-medium uppercase tracking-wide text-content-muted">
            Salary
          </p>

          <p className="mt-0.5 text-base font-semibold sm:text-lg">
            {salary.amount}

            {salary.period && (
              <span className="ml-1.5 text-xs font-normal text-content-muted">
                {salary.period}
              </span>
            )}
          </p>
        </div>

        <div className="mt-3.5 flex items-center gap-2">
          {applied || applicationStatusLoading || closed ? (
            <button
              type="button"
              disabled
              className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold ${
                applied
                  ? "border border-status-success/20 bg-status-success-light text-status-success"
                  : "bg-surface-muted text-content-muted"
              }`}
            >
              {applied && <CheckCircle2 size={18} />}
              {applied
                ? "Applied"
                : applicationStatusLoading
                  ? "Checking..."
                  : "Applications closed"}
            </button>
          ) : (
            <Link
              to={`/job/${job.id}`}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <CheckCircle2 size={18} />
              {job.external_apply ? "View company application" : "View & apply"}
            </Link>
          )}

          <button
            type="button"
            onClick={onToggleSave}
            aria-label={saved ? "Remove saved job" : "Save job"}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
              saved
                ? "border-brand-primary bg-brand-primary text-white"
                : "border-line-default text-content-secondary hover:bg-surface-page"
            }`}
          >
            {saved ? <BookmarkCheck size={20} /> : <Bookmark size={20} />}
          </button>

          <button
            type="button"
            onClick={onCopyLink}
            aria-label="Copy job link"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line-default text-content-secondary hover:bg-surface-page"
          >
            <Link2 size={20} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
        <div
          className={`mb-3.5 flex items-start gap-2 rounded-lg border p-3 text-[13px] ${
            job.resume_required
              ? "border-status-warning/20 bg-status-warning-light text-status-warning"
              : "border-status-success/20 bg-status-success-light text-status-success"
          }`}
        >
          <FileText size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong>Resume {job.resume_required ? "required" : "optional"}</strong>
            {job.resume_required
              ? " to apply for this job."
              : " for this job."}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-line-default bg-white p-3">
            <p className="flex items-center gap-1.5 text-xs text-content-muted">
              <Clock3 size={14} />
              Job type
            </p>
            <p className="mt-1 text-[13px] font-semibold text-content-primary">
              {formatDuration(job.job_duration)}
            </p>
          </div>

          <div className="rounded-lg border border-line-default bg-white p-3">
            <p className="flex items-center gap-1.5 text-xs text-content-muted">
              <UserRound size={14} />
              Experience
            </p>
            <p className="mt-1 text-[13px] font-semibold text-content-primary">
              {job.experience_level_name || "Any experience"}
            </p>
          </div>

          <div className="rounded-lg border border-line-default bg-white p-3">
            <p className="flex items-center gap-1.5 text-xs text-content-muted">
              <Users size={14} />
              Openings
            </p>
            <p className="mt-1 text-[13px] font-semibold text-content-primary">
              {job.number_of_vacancies}
            </p>
          </div>

          {applicantCount !== null && (
            <div className="rounded-lg border border-line-default bg-white p-3">
              <p className="flex items-center gap-1.5 text-xs text-content-muted">
                <Users size={14} />
                Applicants
              </p>
              <p className="mt-1 text-[13px] font-semibold text-content-primary">
                <NumericValue>{applicantCount}</NumericValue>
              </p>
            </div>
          )}

          <div className="rounded-lg border border-line-default bg-white p-3">
            <p className="flex items-center gap-1.5 text-xs text-content-muted">
              <CalendarDays size={14} />
              Starts
            </p>
            <p className="mt-1 text-[13px] font-semibold text-content-primary">
              {formatDate(job.job_start_date)}
            </p>
          </div>

          <div className="rounded-lg border border-line-default bg-white p-3">
            <p className="flex items-center gap-1.5 text-xs text-content-muted">
              <CalendarDays size={14} />
              Ends
            </p>
            <p className="mt-1 text-[13px] font-semibold text-content-primary">
              {formatDate(job.job_end_date)}
            </p>
          </div>
        </div>

        <p className={`mt-3.5 text-[13px] font-semibold ${deadline.tone}`}>
          {deadline.text}
        </p>

        <h3 className="mt-4 text-sm font-semibold text-content-primary">
          About this job
        </h3>

        <p className="mt-2 whitespace-pre-line break-words text-[13px] leading-6 text-content-secondary">
          {job.job_description}
        </p>
      </div>
    </div>
  );
}

// ==========================================
// FIND JOBS PAGE
// ==========================================

// Custom job pin. The HTML is static; job titles are rendered safely by React.
function createJobMarkerIcon(jobCount: number) {
  const countBadge = jobCount > 1
    ? `<span style="position:absolute;top:-7px;right:-8px;min-width:17px;height:17px;padding:0 4px;display:flex;align-items:center;justify-content:center;background:#10324D;border:1px solid white;border-radius:999px;color:white;font:600 10px/1 sans-serif">${jobCount}</span>`
    : "";

  return divIcon({
    className: "custom-job-marker",
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;box-sizing:border-box;background:#FF812D;border:2px solid white;border-radius:50%;box-shadow:0 3px 8px rgba(0,0,0,.25)">
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>
      </svg>
      ${countBadge}
      <span style="position:absolute;bottom:-8px;left:50%;transform:translateX(-50%);width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #FF812D"></span>
    </div>`,
    iconSize: [34, 40],
    iconAnchor: [17, 40],
    popupAnchor: [0, -36],
    tooltipAnchor: [18, -23],
  });
}

function NearbyMapBounds({ latitude, longitude, radiusKm }: { latitude: number; longitude: number; radiusKm: number }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    map.fitBounds(latLng(latitude, longitude).toBounds(radiusKm * 2000), { padding: [20, 20] });
  }, [map, latitude, longitude, radiusKm]);
  return null;
}

export default function FindJobs() {
  const [searchParams, setSearchParams] = useSearchParams();

  // auth
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => hasValidAccessToken());

  // search
  const [keyword, setKeyword] = useState(searchParams.get("search") || "");
  const [submittedKeyword, setSubmittedKeyword] = useState(
    searchParams.get("search") || "",
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readStorage<string[]>(RECENT_KEY, []),
  );
  const [searchFocused, setSearchFocused] = useState(false);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [experienceLevels, setExperienceLevels] = useState<DropdownOption[]>([]);
  const [experienceLevelsError, setExperienceLevelsError] = useState("");

  // filters
  const [experienceLevel, setExperienceLevel] = useState("");
  const [durations, setDurations] = useState<string[]>([]);
  const [salaryTypes, setSalaryTypes] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<number[]>([]);
  const [selectedPlaces, setSelectedPlaces] = useState<string[]>([]);
  const [minPay, setMinPay] = useState(0);
  const [maxPay, setMaxPay] = useState(0);
  const [minOpenings, setMinOpenings] = useState(0);
  const [startsWithin, setStartsWithin] = useState<StartFilter>("ANY");
  const [posted, setPosted] = useState<PostedFilter>("ANY");
  const [locationText, setLocationText] = useState(
    searchParams.get("location") || "",
  );
  const [sortBy, setSortBy] = useState<SortOption>("LATEST");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [hideClosed, setHideClosed] = useState(false);
  const [resumeNotRequired, setResumeNotRequired] = useState(false);
  const [closingSoon, setClosingSoon] = useState(false);
  const [noApplicantsOnly, setNoApplicantsOnly] = useState(false);
  const [hideApplied, setHideApplied] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);

  // data
  const [jobs, setJobs] = useState<Job[]>([]);
  const [gps, setGps] = useState<{ latitude: number; longitude: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState(25);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const gpsRequest = useRef(0);
  const jobsRequest = useRef(0);
  useEffect(() => () => { gpsRequest.current++; jobsRequest.current++; }, []);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [appliedJobIds, setAppliedJobIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [applicationStatusLoading, setApplicationStatusLoading] =
    useState(false);
  const [applicationStatusError, setApplicationStatusError] = useState("");

  // ui
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [filterResetKey, setFilterResetKey] = useState(0);
  const [showMap, setShowMap] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [savedIds, setSavedIds] = useState<number[]>(() =>
    readStorage<number[]>(SAVED_KEY, []),
  );
  const [toast, setToast] = useState("");

  const toastTimer = useRef<number | undefined>(undefined);
  const resultsRef = useRef<HTMLDivElement>(null);

  // A complete 6-digit value in the area box is searched on the server by
  // pincode. Anything else (like "Beed") is still matched in the browser.
  const serverPincode = PINCODE_REGEX.test(locationText.trim())
    ? locationText.trim()
    : "";

  // ------------------------------------------
  // DATA
  // ------------------------------------------

  const loadJobs = useCallback(
    async (
      searchKeyword: string,
      searchPincode = "",
      showRefreshLoader = false,
    ): Promise<void> => {
      const requestId = ++jobsRequest.current;
      if (showRefreshLoader) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setRefreshing(false);
      }

      setError("");

      try {
        if (gps) {
          const payload = { ...gps, radius_km: radiusKm, page_size: 20 };
          const first = await jobService.getNearbyJobsByGps({ ...payload, page: 1 });
          const rows: Job[] = [...first.jobs];
          for (let next = 2; next <= first.total_pages; next++) {
            if (requestId !== jobsRequest.current) return;
            const result = await jobService.getNearbyJobsByGps({ ...payload, page: next });
            rows.push(...result.jobs);
          }
          if (requestId !== jobsRequest.current) return;
          setJobs([...new Map(rows.map(row => [row.id, row])).values()]);
          setLastUpdated(new Date());
          return;
        }
        const searchPayload = {
          keyword: searchKeyword.trim(),
          pincode: searchPincode,
          page_size: 50,
        };
        const response = await api.post<JobsResponse>("/jobs/search/", {
          ...searchPayload,
          page: 1,
        });

        if (!response.data.success || !Array.isArray(response.data.data)) {
          throw new Error(response.data.message || "Unable to load jobs.");
        }

        const totalPages = Math.max(1, response.data.total_pages || 1);
        const remainingPages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) =>
            api.post<JobsResponse>("/jobs/search/", {
              ...searchPayload,
              page: index + 2,
            }),
          ),
        );
        const remainingJobs = remainingPages.flatMap((pageResponse) => {
          if (
            !pageResponse.data.success ||
            !Array.isArray(pageResponse.data.data)
          ) {
            throw new Error(
              pageResponse.data.message || "Unable to load all jobs.",
            );
          }
          return pageResponse.data.data;
        });

        if (requestId !== jobsRequest.current) return;
        setJobs([...response.data.data, ...remainingJobs]);
        setLastUpdated(new Date());
      } catch (requestError: unknown) {
        if (requestId === jobsRequest.current) {
          setJobs([]);
          setError(getErrorMessage(requestError));
        }
      } finally {
        if (requestId === jobsRequest.current) { setLoading(false); setRefreshing(false); }
      }
    },
    [gps, radiusKm],
  );

  const loadApplicationStatuses = useCallback(async (): Promise<void> => {
    if (!isLoggedIn) {
      setAppliedJobIds(new Set());
      setApplicationStatusError("");
      setApplicationStatusLoading(false);
      return;
    }

    setApplicationStatusLoading(true);
    setApplicationStatusError("");

    try {
      const applications = await applicationsService.getMyApplications();
      setAppliedJobIds(
        new Set(
          applications
            .filter(
              (application) =>
                application.is_active !== false &&
                application.status !== "CANCELLED",
            )
            .map((application) => application.job),
        ),
      );
    } catch (requestError: unknown) {
      setApplicationStatusError(getErrorMessage(requestError));
    } finally {
      setApplicationStatusLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    void loadJobs(submittedKeyword, serverPincode);
  }, [loadJobs, submittedKeyword, serverPincode]);

  useEffect(() => {
    void loadApplicationStatuses();
  }, [loadApplicationStatuses]);

  // job categories from the backend (used by the Category filter)
  useEffect(() => {
    let active = true;

    api
      .post<{
        success: boolean;
        data: { id: number; name: string; is_active?: boolean }[];
      }>("/common/job-category/list/", {})
      .then((response) => {
        if (
          !active ||
          !response.data.success ||
          !Array.isArray(response.data.data)
        ) {
          return;
        }

        setCategories(
          response.data.data
            .filter((item) => item.is_active !== false && item.name)
            .map((item) => ({ id: Number(item.id), name: item.name })),
        );
      })
      .catch(() => {
        // The category filter simply stays hidden if this call fails.
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    jobService
      .getExperienceLevels()
      .then((levels) => {
        if (active) {
          setExperienceLevels(levels.filter((level) => level.name));
          setExperienceLevelsError("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setExperienceLevelsError(getErrorMessage(error));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => window.clearTimeout(toastTimer.current);
  }, []);

  // keep login state in sync if the token changes in another tab
  useEffect(() => {
    const sync = () => setIsLoggedIn(hasValidAccessToken());

    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);

    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);

  // close the quick view with Escape and lock page scroll while it is open
  useEffect(() => {
    if (!selectedJob) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedJob(null);
    };

    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [selectedJob]);

  // ------------------------------------------
  // ACTIONS
  // ------------------------------------------

  function showToast(message: string): void {
    setToast(message);

    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2200);
  }

  function runSearch(term: string): void {
    const nextKeyword = term.trim();

    setKeyword(nextKeyword);
    setSubmittedKeyword(nextKeyword);
    setSearchParams(nextKeyword ? { search: nextKeyword } : {}, {
      replace: true,
    });
    setSearchFocused(false);

    if (!nextKeyword) return;

    const updated = [
      nextKeyword,
      ...recentSearches.filter(
        (item) => item.toLowerCase() !== nextKeyword.toLowerCase(),
      ),
    ].slice(0, 5);

    setRecentSearches(updated);
    writeStorage(RECENT_KEY, updated);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    runSearch(keyword);
  }

  function stopNearby(): void {
    gpsRequest.current++;
    setLocating(false);
    setGps(null);
    setShowMap(false);
    setGpsAccuracy(null);
    setGpsError("");
    setPage(1);
    setSortBy(current => current === "DISTANCE" ? "LATEST" : current);
  }

  function locateNearby(): void {
    setGpsError("");
    if (!window.isSecureContext || !navigator.geolocation) {
      setGpsError("Location is unavailable. Use HTTPS or search by area or pincode.");
      return;
    }
    const requestId = ++gpsRequest.current;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (requestId !== gpsRequest.current) return;
      if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude) || Math.abs(coords.latitude) > 90 || Math.abs(coords.longitude) > 180) {
        setLocating(false);
        setGpsError("Invalid location received. Please try again." + (gps ? " Showing results from your previous location." : ""));
        return;
      }
      // Start a fresh nearby search without old filters hiding results.
      clearFilters();
      runSearch("");
      setGpsAccuracy(Number.isFinite(coords.accuracy) ? Math.round(coords.accuracy) : null);
      setJobs([]);
      setLoading(true);
      jobsRequest.current++;
      setGps({ latitude: coords.latitude, longitude: coords.longitude });
      setLocating(false);
      setSortBy("DISTANCE");
      setPage(1);
    }, (err) => {
      if (requestId !== gpsRequest.current) return;
      setLocating(false);
      const message = err.code === 1
        ? "Location permission denied. Allow location access or search manually."
        : err.code === 3
          ? "Location request timed out. Try again or search manually."
          : "Location unavailable. Search by area or pincode instead.";
      setGpsError(message + (gps ? " Showing results from your previous location." : ""));
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  }

  function clearFilters(): void {
    setFilterResetKey((value) => value + 1);
    stopNearby();
    setDurations([]);
    setSalaryTypes([]);
    setSelectedCategories([]);
    setSelectedPlaces([]);
    setMinPay(0);
    setMaxPay(0);
    setMinOpenings(0);
    setStartsWithin("ANY");
    setExperienceLevel("");
    setPosted("ANY");
    setLocationText("");
    setUrgentOnly(false);
    setFeaturedOnly(false);
    setHideClosed(false);
    setResumeNotRequired(false);
    setClosingSoon(false);
    setNoApplicantsOnly(false);
    setHideApplied(false);
    setSavedOnly(false);
  }

  function toggleSave(jobId: number): void {
    setSavedIds((current) => {
      const exists = current.includes(jobId);
      const updated = exists
        ? current.filter((id) => id !== jobId)
        : [...current, jobId];

      writeStorage(SAVED_KEY, updated);
      showToast(exists ? "Removed from saved jobs" : "Job saved");

      return updated;
    });
  }

  async function copyLink(jobId: number): Promise<void> {
    const url = `${window.location.origin}/job/${jobId}`;

    try {
      await navigator.clipboard.writeText(url);
      showToast("Job link copied");
    } catch {
      showToast("Could not copy the job link");
    }
  }

  function goToPage(nextPage: number): void {
    setPage(nextPage);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Switch between List and Map. On phones, scroll down so the result is visible.
  function switchView(toMap: boolean): void {
    setShowMap(toMap);

    if (window.innerWidth < 1024) {
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    }
  }

  // ------------------------------------------
  // DERIVED DATA
  // ------------------------------------------

  const durationCounts = useMemo(() => {
    const counts: Record<string, number> = {};

    jobs.forEach((job) => {
      counts[job.job_duration] = (counts[job.job_duration] || 0) + 1;
    });

    return counts;
  }, [jobs]);

  const salaryTypeCounts = useMemo(() => {
    const counts: Record<string, number> = {};

    jobs.forEach((job) => {
      counts[job.salary_type] = (counts[job.salary_type] || 0) + 1;
    });

    return counts;
  }, [jobs]);

  // categories that have jobs (plus any that are selected), most jobs first
  const categoryItems = useMemo(() => {
    const counts = new Map<number, number>();

    jobs.forEach((job) => {
      if (job.job_category != null) {
        const id = Number(job.job_category);

        counts.set(id, (counts.get(id) || 0) + 1);
      }
    });

    return categories
      .map((category) => ({
        id: category.id,
        name: category.name,
        count: counts.get(category.id) || 0,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [categories, jobs]);

  // towns / areas taken from the job addresses, most jobs first
  const placeItems = useMemo(
    () => countBy(jobs.map((job) => extractPlace(job.address))),
    [jobs],
  );

  const visibleJobs = useMemo(() => {
    const place = locationText.trim().toLowerCase();
    const postedDays = posted === "ANY" ? 0 : Number(posted);

    const filtered = jobs.filter((job) => {
      if (gps && submittedKeyword.trim()) {
        const term = submittedKeyword.trim().toLowerCase();
        if (!`${job.job_title} ${job.job_description}`.toLowerCase().includes(term)) return false;
      }
      if (
        experienceLevel &&
        String(job.experience_level ?? "") !== experienceLevel
      ) {
        return false;
      }

      if (durations.length > 0 && !durations.includes(job.job_duration)) {
        return false;
      }

      if (salaryTypes.length > 0 && !salaryTypes.includes(job.salary_type)) {
        return false;
      }

      if (
        selectedCategories.length > 0 &&
        !(
          job.job_category != null &&
          selectedCategories.includes(Number(job.job_category))
        )
      ) {
        return false;
      }

      if (selectedPlaces.length > 0) {
        const jobPlace = extractPlace(job.address);

        if (!jobPlace || !selectedPlaces.includes(jobPlace)) return false;
      }

      if (minPay > 0 && dailyEquivalent(job) < minPay) return false;
      if (maxPay > 0 && (dailyEquivalent(job) <= 0 || dailyEquivalent(job) > maxPay)) return false;

      if (minOpenings > 0 && job.number_of_vacancies < minOpenings) {
        return false;
      }

      if (
        startsWithin !== "ANY" &&
        !startsWithinDays(job, Number(startsWithin))
      ) {
        return false;
      }

      if (urgentOnly && !job.is_urgent) return false;
      if (featuredOnly && !job.is_featured) return false;

      if (hideClosed && isDeadlineExpired(job.application_deadline)) {
        return false;
      }

      if (resumeNotRequired && job.resume_required) return false;

      if (closingSoon && !isClosingSoon(job.application_deadline)) {
        return false;
      }

      if (noApplicantsOnly && getApplicantCount(job) !== 0) return false;

      if (hideApplied && appliedJobIds.has(job.id)) return false;

      if (savedOnly && !savedIds.includes(job.id)) return false;

      if (place) {
        const text = `${job.address} ${job.pincode} ${job.district_name || ""} ${job.state_name || ""}`.toLowerCase();

        if (!text.includes(place)) return false;
      }

      if (postedDays > 0) {
        const created = parseDate(job.created_at);

        if (!created) return false;

        if (Date.now() - created.getTime() > postedDays * 86_400_000) {
          return false;
        }
      }

      return true;
    });

    return [...filtered].sort((first, second) => {
      // Prioritize urgent jobs, followed by featured and regular jobs.
      const firstPriority = first.is_urgent ? 0 : first.is_featured ? 1 : 2;
      const secondPriority = second.is_urgent ? 0 : second.is_featured ? 1 : 2;

      if (firstPriority !== secondPriority) {
        return firstPriority - secondPriority;
      }

      if (sortBy === "DISTANCE") return (first.distance_km ?? Infinity) - (second.distance_km ?? Infinity);
      if (sortBy === "TITLE") {
        return first.job_title.localeCompare(second.job_title);
      }

      if (sortBy === "SALARY") return salaryValue(second) - salaryValue(first);

      if (sortBy === "DEADLINE") {
        return deadlineSortValue(first) - deadlineSortValue(second);
      }

      if (sortBy === "OPENINGS") {
        return second.number_of_vacancies - first.number_of_vacancies;
      }

      return (
        new Date(second.created_at || 0).getTime() -
        new Date(first.created_at || 0).getTime()
      );
    });
  }, [
    appliedJobIds,
    gps,
    submittedKeyword,
    closingSoon,
    durations,
    experienceLevel,
    featuredOnly,
    hideApplied,
    hideClosed,
    jobs,
    locationText,
    minOpenings,
    minPay,
    maxPay,
    noApplicantsOnly,
    posted,
    resumeNotRequired,
    salaryTypes,
    savedIds,
    savedOnly,
    selectedCategories,
    selectedPlaces,
    sortBy,
    startsWithin,
    urgentOnly,
  ]);

  // back to page 1 when the search or filters change (saving a job does not)
  useEffect(() => {
    setPage(1);
  }, [
    closingSoon,
    durations,
    experienceLevel,
    featuredOnly,
    hideApplied,
    hideClosed,
    jobs,
    locationText,
    minOpenings,
    minPay,
    maxPay,
    noApplicantsOnly,
    posted,
    resumeNotRequired,
    salaryTypes,
    savedOnly,
    selectedCategories,
    selectedPlaces,
    sortBy,
    startsWithin,
    urgentOnly,
  ]);

  const totalPages = Math.max(1, Math.ceil(visibleJobs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;

  const pagedJobs = visibleJobs.slice(firstIndex, firstIndex + PAGE_SIZE);

  const mapJobs = useMemo(() => visibleJobs.flatMap((job) => {
    if (job.job_latitude == null || job.job_longitude == null ||
        String(job.job_latitude).trim() === "" || String(job.job_longitude).trim() === "") return [];
    const latitude = Number(job.job_latitude);
    const longitude = Number(job.job_longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return [];
    return [{ job, latitude, longitude }];
  }), [visibleJobs]);

  const mapLocations = useMemo(() => {
    const locations = new Map<
      string,
      { latitude: number; longitude: number; jobs: Job[] }
    >();

    mapJobs.forEach(({ job, latitude, longitude }) => {
      const key = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
      const location = locations.get(key);

      if (location) {
        location.jobs.push(job);
      } else {
        locations.set(key, { latitude, longitude, jobs: [job] });
      }
    });

    return Array.from(locations.values());
  }, [mapJobs]);

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];

    if (experienceLevel) {
      const selectedLevel = experienceLevels.find(
        (option) => String(option.id) === experienceLevel,
      );
      chips.push({
        key: "experience",
        label: selectedLevel?.name || "Experience level",
        onRemove: () => setExperienceLevel(""),
      });
    }

    durations.forEach((value) =>
      chips.push({
        key: `d-${value}`,
        label: formatDuration(value),
        onRemove: () => setDurations((list) => list.filter((v) => v !== value)),
      }),
    );

    selectedCategories.forEach((id) =>
      chips.push({
        key: `c-${id}`,
        label: categories.find((category) => category.id === id)?.name || "Category",
        onRemove: () =>
          setSelectedCategories((list) => list.filter((v) => v !== id)),
      }),
    );

    selectedPlaces.forEach((value) =>
      chips.push({
        key: `p-${value}`,
        label: value,
        onRemove: () =>
          setSelectedPlaces((list) => list.filter((v) => v !== value)),
      }),
    );

    salaryTypes.forEach((value) =>
      chips.push({
        key: `s-${value}`,
        label: salaryTypeLabel(value),
        onRemove: () =>
          setSalaryTypes((list) => list.filter((v) => v !== value)),
      }),
    );

    if (minPay > 0) {
      chips.push({
        key: "min-pay",
        label: `₹${minPay.toLocaleString("en-IN")}+ per day`,
        onRemove: () => setMinPay(0),
      });
    }

    if (maxPay > 0) {
      chips.push({ key: "max-pay", label: `Up to ₹${maxPay.toLocaleString("en-IN")} per day`, onRemove: () => setMaxPay(0) });
    }

    if (minOpenings > 0) {
      chips.push({
        key: "min-openings",
        label: `${minOpenings}+ openings`,
        onRemove: () => setMinOpenings(0),
      });
    }

    if (startsWithin !== "ANY") {
      chips.push({
        key: "starts",
        label: `Starts ${startOptions
          .find((option) => option.value === startsWithin)!
          .label.toLowerCase()}`,
        onRemove: () => setStartsWithin("ANY"),
      });
    }

    if (posted !== "ANY") {
      chips.push({
        key: "posted",
        label: postedOptions.find((option) => option.value === posted)!.label,
        onRemove: () => setPosted("ANY"),
      });
    }

    if (locationText.trim()) {
      chips.push({
        key: "location",
        label: PINCODE_REGEX.test(locationText.trim())
          ? `Pincode ${locationText.trim()}`
          : `Near “${locationText.trim()}”`,
        onRemove: () => setLocationText(""),
      });
    }

    if (urgentOnly) {
      chips.push({
        key: "urgent",
        label: "Urgent hiring",
        onRemove: () => setUrgentOnly(false),
      });
    }

    if (featuredOnly) {
      chips.push({
        key: "featured",
        label: "Featured",
        onRemove: () => setFeaturedOnly(false),
      });
    }

    if (hideClosed) {
      chips.push({
        key: "open",
        label: "Open for applications",
        onRemove: () => setHideClosed(false),
      });
    }

    if (resumeNotRequired) {
      chips.push({
        key: "no-resume",
        label: "No resume needed",
        onRemove: () => setResumeNotRequired(false),
      });
    }

    if (closingSoon) {
      chips.push({
        key: "closing-soon",
        label: "Closing soon",
        onRemove: () => setClosingSoon(false),
      });
    }

    if (noApplicantsOnly) {
      chips.push({
        key: "no-applicants",
        label: "No applicants yet",
        onRemove: () => setNoApplicantsOnly(false),
      });
    }

    if (hideApplied) {
      chips.push({
        key: "hide-applied",
        label: "Hide applied jobs",
        onRemove: () => setHideApplied(false),
      });
    }

    if (savedOnly) {
      chips.push({
        key: "saved",
        label: "Saved jobs",
        onRemove: () => setSavedOnly(false),
      });
    }

    return chips;
  }, [
    categories,
    closingSoon,
    durations,
    experienceLevel,
    experienceLevels,
    featuredOnly,
    hideApplied,
    hideClosed,
    locationText,
    minOpenings,
    minPay,
    maxPay,
    noApplicantsOnly,
    posted,
    resumeNotRequired,
    salaryTypes,
    savedOnly,
    selectedCategories,
    selectedPlaces,
    startsWithin,
    urgentOnly,
  ]);

  const filterCount = activeChips.length;

  const showRecent =
    searchFocused && recentSearches.length > 0 && keyword.trim() === "";

  // ------------------------------------------
  // FILTER PANEL (used in the sidebar and the mobile drawer)
  // ------------------------------------------

  function renderFilters(scope: string): ReactNode {
    return (
      <div className="divide-y divide-slate-100">
        <FilterGroup title="Job type">
          <div className="space-y-0.5">
            {durationOptions.map((option) => (
              <CheckRow
                key={option.value}
                label={option.label}
                count={durationCounts[option.value] || 0}
                checked={durations.includes(option.value)}
                onChange={() =>
                  setDurations((list) => toggleValue(list, option.value))
                }
              />
            ))}
          </div>
        </FilterGroup>

        {categoryItems.length > 0 && (
          <FilterGroup title="Job category">
            <LimitedList
              key={`category-${filterResetKey}`}
              items={categoryItems}
              limit={FILTER_LIST_LIMIT}
              render={(category) => (
                <CheckRow
                  label={category.name}
                  count={category.count}
                  checked={selectedCategories.includes(category.id)}
                  onChange={() =>
                    setSelectedCategories((list) =>
                      toggleValue(list, category.id),
                    )
                  }
                />
              )}
            />
          </FilterGroup>
        )}

        {placeItems.length > 0 && (
          <FilterGroup title="Location">
            <LimitedList
              key={`place-${filterResetKey}`}
              items={placeItems}
              limit={FILTER_LIST_LIMIT}
              render={(item) => (
                <CheckRow
                  label={item.label}
                  count={item.count}
                  checked={selectedPlaces.includes(item.label)}
                  onChange={() =>
                    setSelectedPlaces((list) => toggleValue(list, item.label))
                  }
                />
              )}
            />
          </FilterGroup>
        )}

        <FilterGroup title="Pay per day">
          <div className="space-y-0.5">
            <RadioRow
              name={`min-pay-${scope}`}
              label="Any pay"
              checked={minPay === 0 && maxPay === 0}
              onChange={() => { setMinPay(0); setMaxPay(0); }}
            />

            {MIN_PAY_OPTIONS.map((amount) => (
              <RadioRow
                key={amount}
                name={`min-pay-${scope}`}
                label={`₹${amount.toLocaleString("en-IN")}+ per day`}
                checked={minPay === amount && maxPay === 0}
                onChange={() => { setMinPay(amount); setMaxPay(0); }}
              />
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-xs text-content-secondary">Min (₹)
              <input type="number" min={0} step={1} value={minPay || ""} placeholder="Any" onChange={(event) => setMinPay(Math.max(0, Math.floor(Number(event.target.value) || 0)))} className="mt-1 h-9 w-full rounded-lg border border-line-default px-2 text-[13px] outline-none focus:border-brand-primary" />
            </label>
            <label className="text-xs text-content-secondary">Max (₹)
              <input type="number" min={0} step={1} value={maxPay || ""} placeholder="Any" onChange={(event) => setMaxPay(Math.max(0, Math.floor(Number(event.target.value) || 0)))} className="mt-1 h-9 w-full rounded-lg border border-line-default px-2 text-[13px] outline-none focus:border-brand-primary" />
            </label>
          </div>
          {maxPay > 0 && maxPay < minPay && <p role="alert" className="mt-1 text-xs text-status-danger">Maximum pay must be at least minimum pay.</p>}
          <p className="mt-2 text-[11px] leading-4 text-content-muted">
            Monthly and yearly pay is converted to a per-day amount.
            Negotiable jobs are hidden when a pay is chosen.
          </p>
        </FilterGroup>

        {experienceLevels.length > 0 && (
          <FilterGroup title="Experience level">
            <div className="space-y-0.5">
              <RadioRow
                name={`experience-${scope}`}
                label="Any experience"
                checked={!experienceLevel}
                onChange={() => setExperienceLevel("")}
              />

              {experienceLevels.map((level) => (
                <RadioRow
                  key={level.id}
                  name={`experience-${scope}`}
                  label={level.name}
                  checked={experienceLevel === String(level.id)}
                  onChange={() => setExperienceLevel(String(level.id))}
                />
              ))}
            </div>
          </FilterGroup>
        )}

        <FilterGroup title="Date posted">
          <div className="space-y-0.5">
            {postedOptions.map((option) => (
              <RadioRow
                key={option.value}
                name={`posted-${scope}`}
                label={option.label}
                checked={posted === option.value}
                onChange={() => setPosted(option.value)}
              />
            ))}
          </div>
        </FilterGroup>

        <FilterGroup title="Job starts" defaultOpen={false}>
          <div className="space-y-0.5">
            {startOptions.map((option) => (
              <RadioRow
                key={option.value}
                name={`starts-${scope}`}
                label={option.label}
                checked={startsWithin === option.value}
                onChange={() => setStartsWithin(option.value)}
              />
            ))}
          </div>
        </FilterGroup>

        <FilterGroup title="Openings" defaultOpen={false}>
          <div className="space-y-0.5">
            <RadioRow
              name={`openings-${scope}`}
              label="Any number"
              checked={minOpenings === 0}
              onChange={() => setMinOpenings(0)}
            />

            {OPENING_OPTIONS.map((amount) => (
              <RadioRow
                key={amount}
                name={`openings-${scope}`}
                label={`${amount} or more`}
                checked={minOpenings === amount}
                onChange={() => setMinOpenings(amount)}
              />
            ))}
            <label className="mt-2 block text-xs text-content-secondary">Custom minimum openings
              <input type="number" min={0} step={1} value={minOpenings || ""} placeholder="Any" onChange={(event) => setMinOpenings(Math.max(0, Math.floor(Number(event.target.value) || 0)))} className="mt-1 h-9 w-full rounded-lg border border-line-default px-3 text-[13px] outline-none focus:border-brand-primary" />
            </label>
          </div>
        </FilterGroup>

        {Object.keys(salaryTypeCounts).length > 0 && (
          <FilterGroup title="Pay type" defaultOpen={false}>
            <div className="space-y-0.5">
              {Object.keys(salaryTypeCounts).map((type) => (
                <CheckRow
                  key={type}
                  label={salaryTypeLabel(type)}
                  count={salaryTypeCounts[type]}
                  checked={salaryTypes.includes(type)}
                  onChange={() =>
                    setSalaryTypes((list) => toggleValue(list, type))
                  }
                />
              ))}
            </div>
          </FilterGroup>
        )}

        <FilterGroup title="Area or pincode">
          <div className="relative">
            <MapPin
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-content-muted"
            />

            <input
              value={locationText}
              onChange={(event) => setLocationText(event.target.value)}
              placeholder="Area or 6-digit pincode"
              aria-label="Area or pincode"
              className="h-10 w-full rounded-lg border border-line-default pl-9 pr-3 text-[13px] outline-none focus:border-brand-primary focus:ring-4 focus:ring-brand-light"
            />
          </div>
        </FilterGroup>

        <FilterGroup title="Show only">
          <div className="space-y-0.5">
            <CheckRow
              label="Urgent hiring"
              checked={urgentOnly}
              onChange={() => setUrgentOnly((value) => !value)}
            />
            <CheckRow
              label="Featured jobs"
              checked={featuredOnly}
              onChange={() => setFeaturedOnly((value) => !value)}
            />
            <CheckRow
              label="Open for applications"
              checked={hideClosed}
              onChange={() => setHideClosed((value) => !value)}
            />
            <CheckRow
              label="Closing soon (3 days)"
              checked={closingSoon}
              onChange={() => setClosingSoon((value) => !value)}
            />
            <CheckRow
              label="No resume needed"
              checked={resumeNotRequired}
              onChange={() => setResumeNotRequired((value) => !value)}
            />
            <CheckRow
              label="No applicants yet"
              checked={noApplicantsOnly}
              onChange={() => setNoApplicantsOnly((value) => !value)}
            />
            {isLoggedIn && (
              <CheckRow
                label="Hide jobs I applied to"
                checked={hideApplied}
                onChange={() => setHideApplied((value) => !value)}
              />
            )}
            <CheckRow
              label={
                <>
                  Saved jobs (
                  <NumericValue>{savedIds.length}</NumericValue>)
                </>
              }
              checked={savedOnly}
              onChange={() => setSavedOnly((value) => !value)}
            />
          </div>
        </FilterGroup>
      </div>
    );
  }

  // ------------------------------------------
  // RENDER
  // ------------------------------------------

  return (
    <main className="min-h-screen bg-surface-page text-content-secondary">
      <SEO
        title="Find Daily Wage Jobs Near You - Pune, Satara"
        description="Browse local daily wage, part-time and full-time jobs in Pune, Satara and across Maharashtra. Compare pay and location, apply and track your applications."
        canonicalPath="/find-jobs"
      />
      {/* SEARCH BAR */}
      <section className="relative z-30 bg-brand-dark px-3 pb-2 pt-2 text-white sm:px-4 sm:pb-6 sm:pt-6">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-base font-semibold tracking-tight sm:text-2xl">
            Find Daily Wage Jobs Near You
          </h1>
          <p className="hidden sm:block mt-1 text-xs text-brand-light/80 sm:text-[13px]">
            Find local daily wage, part-time and full-time jobs in Pune, Satara and across Maharashtra.
          </p>

          <form
            onSubmit={handleSearch}
            role="search"
            className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-white p-1 shadow-lg sm:mt-4 sm:gap-2 sm:rounded-xl sm:p-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto] xl:items-center xl:gap-0 xl:p-1.5"
          >
            {/* keyword */}
            <div className="relative col-span-2 rounded-lg border border-line-default sm:col-span-2 xl:col-span-1 xl:rounded-none xl:border-0">
              <Search
                size={17}
                className="pointer-events-none absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 text-content-muted"
              />

              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
                placeholder="Search by job title or skill"
                aria-label="Search jobs"
                className="h-8 sm:h-11 w-full rounded-lg bg-transparent pl-8 sm:pl-10 pr-10 text-xs sm:text-sm text-content-primary outline-none placeholder:text-content-muted focus:ring-4 focus:ring-brand-light"
              />

              {keyword && (
                <button
                  type="button"
                  onClick={() => runSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-content-muted hover:bg-surface-muted"
                >
                  <X size={16} />
                </button>
              )}

              {showRecent && (
                <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-xl border border-line-default bg-white p-2 text-brand-dark shadow-xl">
                  <div className="flex items-center justify-between px-2 py-1">
                    <span className="text-xs font-semibold text-content-muted">
                      Recent searches
                    </span>

                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        setRecentSearches([]);
                        writeStorage(RECENT_KEY, []);
                      }}
                      className="text-xs font-semibold text-brand-primary hover:underline"
                    >
                      Clear
                    </button>
                  </div>

                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => runSearch(term)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs sm:text-sm hover:bg-surface-page"
                    >
                      <History size={15} className="shrink-0 text-content-muted" />
                      <span className="min-w-0 truncate">{term}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* area / pincode */}
            <div className="relative rounded-lg border border-line-default xl:rounded-none xl:border-0 xl:border-l">
              <MapPin
                size={17}
                className="pointer-events-none absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 text-content-muted"
              />

              <input
                value={locationText}
                onChange={(event) => setLocationText(event.target.value)}
                placeholder="Area or 6-digit pincode"
                aria-label="Area or pincode"
                className="h-8 sm:h-11 w-full rounded-lg bg-transparent pl-7 sm:pl-10 pr-1 sm:pr-3 text-xs sm:text-sm text-content-primary outline-none placeholder:text-content-muted focus:ring-4 focus:ring-brand-light"
              />
            </div>

            {/* experience */}
            <label className="relative block rounded-lg border border-line-default xl:rounded-none xl:border-0 xl:border-l">
              <span className="sr-only">Experience level</span>
              <UserRound
                size={17}
                className="pointer-events-none absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 text-content-muted"
                aria-hidden="true"
              />
              <select
                value={experienceLevel}
                onChange={(event) => setExperienceLevel(event.target.value)}
                aria-label="Experience level"
                disabled={experienceLevels.length === 0}
                className="h-8 sm:h-11 w-full appearance-none rounded-lg bg-transparent pl-7 sm:pl-10 pr-5 sm:pr-9 text-xs sm:text-sm text-content-secondary outline-none focus:ring-4 focus:ring-brand-light disabled:text-content-muted"
              >
                <option value="">
                  {experienceLevelsError
                    ? "Experience unavailable"
                    : experienceLevels.length
                      ? "Any experience"
                      : "Loading experience..."}
                </option>
                {experienceLevels.map((level) => (
                  <option key={level.id} value={level.id}>
                    {level.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-1 sm:right-3 top-1/2 -translate-y-1/2 text-content-muted"
                aria-hidden="true"
              />
              {experienceLevelsError && (
                <span className="sr-only" role="status">
                  {experienceLevelsError}
                </span>
              )}
            </label>

            {/* submit */}
            <button
              type="submit"
              data-first-use-guide="action:find-jobs-search"
              data-first-use-title="Search jobs"
              data-first-use-description="Search by job title or keyword and narrow results by location and experience."
              className="inline-flex h-8 sm:h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-lg bg-brand-primary px-4 sm:px-7 text-xs sm:text-sm font-semibold text-white transition hover:bg-brand-hover col-span-2 sm:col-span-2 xl:col-span-1 xl:ml-1.5"
            >
              <Search size={17} />
              Search
            </button>
          </form>

          {/* nearby controls (compact, one row on desktop) */}
          <div className="mt-1.5 sm:mt-3 rounded-xl bg-white/5 p-1 sm:p-2.5">
            <div className="flex flex-wrap items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={locateNearby}
                disabled={locating}
                className="inline-flex h-8 sm:h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-white px-2 sm:px-4 text-xs sm:text-[13px] font-semibold text-brand-dark transition hover:bg-brand-light active:scale-[0.98] disabled:opacity-60 sm:flex-none"
              >
                {locating ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <MapPin size={16} />
                )}
                <span className="truncate">
                  {locating
                    ? "Getting location..."
                    : gps
                      ? "Refresh my location"
                      : "Use my location"}
                </span>
              </button>

              <label className="inline-flex h-8 sm:h-10 shrink-0 items-center gap-1 sm:gap-2 rounded-lg bg-white/5 pl-1.5 sm:pl-3 pr-1.5 text-xs sm:text-[13px]">
                <span className="font-medium text-white/90">Radius</span>
                <select
                  value={radiusKm}
                  onChange={(event) => setRadiusKm(Number(event.target.value))}
                  aria-label="Search radius"
                  className="h-7 sm:h-8 rounded-md bg-white px-1 sm:px-2 text-xs font-semibold text-brand-dark outline-none"
                >
                  {RADIUS_OPTIONS.map((km) => (
                    <option key={km} value={km}>
                      {km} km
                    </option>
                  ))}
                </select>
              </label>

              {(gps || locating) && (
                <button
                  type="button"
                  onClick={stopNearby}
                  className="inline-flex h-8 sm:h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/30 px-3.5 text-[13px] font-semibold text-white transition hover:bg-white/10 active:scale-[0.98]"
                >
                  <X size={15} />
                  Manual search
                </button>
              )}

              {gps ? (
                <p
                  role="status"
                  className="order-last flex w-full items-center gap-2 px-1 text-xs text-white/90 xl:order-none xl:w-auto xl:flex-1"
                >
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" />
                  </span>
                  <span className="min-w-0">
                    Within {radiusKm} km
                    {gpsAccuracy !== null ? ` · accuracy ~${gpsAccuracy} m` : ""}
                  </span>
                </p>
              ) : (
                !gpsError && (
                  <p className="hidden min-w-0 flex-1 px-1 text-xs text-white/80 lg:block">
                    Use your location to see nearby jobs, sorted by distance, and view them on a map.
                  </p>
                )
              )}

              {gps && (
                <div
                  role="group"
                  aria-label="Result view"
                  className="grid w-full grid-cols-2 rounded-lg bg-black/25 p-1 lg:ml-auto lg:inline-grid lg:w-auto"
                >
                  <button
                    type="button"
                    aria-pressed={!showMap}
                    onClick={() => switchView(false)}
                    className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-5 text-xs font-semibold transition ${
                      !showMap
                        ? "bg-white text-brand-dark shadow-sm"
                        : "text-white/80 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <List size={15} />
                    List
                    <span className={!showMap ? "text-brand-primary" : "text-white/60"}>
                      (<NumericValue>{visibleJobs.length}</NumericValue>)
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={showMap}
                    onClick={() => switchView(true)}
                    className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-5 text-xs font-semibold transition ${
                      showMap
                        ? "bg-white text-brand-dark shadow-sm"
                        : "text-white/80 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <MapIcon size={15} />
                    Map
                    <span className={showMap ? "text-brand-primary" : "text-white/60"}>
                      (<NumericValue>{mapJobs.length}</NumericValue>)
                    </span>
                  </button>
                </div>
              )}
            </div>

            {gpsError && (
              <p
                role="alert"
                className="mt-2 rounded-lg bg-white px-3 py-2 text-[13px] text-status-warning"
              >
                {gpsError}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* THREE COLUMNS: filters | jobs | ads */}
      <section className="mx-auto max-w-7xl px-3 py-2 sm:px-4 sm:py-6">
        <div className="flex items-start gap-4 lg:gap-5">
          {/* LEFT: FILTERS */}
          <aside className="sticky top-4 hidden max-h-[calc(100vh-2rem)] w-64 shrink-0 overflow-y-auto rounded-xl border border-line-default bg-white p-4 shadow-sm lg:block">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-content-primary">
                <Filter size={16} className="text-brand-primary" />
                All filters
              </h2>

              {filterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-semibold text-brand-primary hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>

            {renderFilters("desktop")}
          </aside>

          {/* MIDDLE: RESULTS */}
          <div className="min-w-0 flex-1">
            <div
              ref={resultsRef}
              className="scroll-mt-4 rounded-xl border border-line-default bg-white p-3.5 shadow-sm sm:p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold text-content-primary sm:text-base">
                    {loading
                      ? "Looking for jobs…"
                      : (
                          <>
                            <NumericValue>{visibleJobs.length}</NumericValue>{" "}
                            job{visibleJobs.length === 1 ? "" : "s"} found
                            {submittedKeyword
                              ? ` for “${submittedKeyword}”`
                              : ""}
                            {serverPincode ? (
                              <>
                                {" "}in <NumericValue>{serverPincode}</NumericValue>
                              </>
                            ) : ""}
                          </>
                        )}
                  </h2>

                  {!loading && !error && (
                    <p className="mt-0.5 text-xs text-content-muted">
                      {jobs.length !== visibleJobs.length
                        ? (
                            <>
                              Filtered from{" "}
                              <NumericValue>{jobs.length}</NumericValue>{" "}
                              published jobs ·{" "}
                            </>
                          )
                        : ""}
                      {lastUpdated
                        ? `Updated ${lastUpdated.toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}`
                        : ""}
                    </p>
                  )}
                </div>

                <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowFilters(true)}
                    className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-line-default px-3 text-[13px] font-semibold text-content-secondary hover:bg-surface-page lg:hidden"
                  >
                    <SlidersHorizontal size={15} />
                    Filters
                    {filterCount > 0 && (
                      <span className="rounded-full bg-brand-primary px-1.5 text-xs text-white">
                        <NumericValue>{filterCount}</NumericValue>
                      </span>
                    )}
                  </button>

                  <label className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-content-muted sm:flex-none">
                    <span className="hidden shrink-0 sm:inline">Sort by</span>

                    <select
                      value={sortBy}
                      onChange={(event) =>
                        setSortBy(event.target.value as SortOption)
                      }
                      aria-label="Sort jobs"
                      className="h-9 w-full min-w-0 rounded-lg border border-line-default bg-white px-2.5 text-[13px] font-medium text-content-secondary outline-none focus:border-brand-primary sm:w-auto"
                    >
                      {gps && <option value="DISTANCE">Nearest first</option>}
                      <option value="LATEST">Newest first</option>
                      <option value="SALARY">Highest pay</option>
                      <option value="DEADLINE">Closing soon</option>
                      <option value="OPENINGS">Most openings</option>
                      <option value="TITLE">Job title A–Z</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      void loadJobs(submittedKeyword, serverPincode, true)
                    }
                    disabled={loading || refreshing}
                    aria-label="Refresh jobs"
                    className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-line-default px-3 text-[13px] font-semibold text-content-secondary hover:bg-surface-page disabled:opacity-60"
                  >
                    <RefreshCw
                      size={15}
                      className={refreshing ? "animate-spin" : ""}
                    />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>
                </div>
              </div>

              {activeChips.length > 0 && (
                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line-default pt-3.5">
                  {activeChips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={chip.onRemove}
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-light bg-brand-light py-1 pl-3 pr-2 text-xs font-medium text-brand-hover hover:bg-brand-light"
                    >
                      {chip.label}
                      <X size={13} />
                      <span className="sr-only">Remove filter</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-1 text-xs font-semibold text-content-muted hover:underline"
                  >
                    Clear all
                  </button>
                </div>
              )}
            </div>

            <div className="mt-3 sm:mt-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-status-danger/20 bg-status-danger-light p-4 text-status-danger sm:p-5"
                >
                  <div className="flex gap-3">
                    <AlertCircle size={20} className="mt-0.5 shrink-0" />

                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold">{gps ? "Location detected, but nearby jobs could not be loaded" : "Jobs could not be loaded"}</h3>

                      <p className="mt-1 break-words text-[13px]">{error}</p>

                      <button
                        type="button"
                        onClick={() =>
                          void loadJobs(submittedKeyword, serverPincode)
                        }
                        className="mt-3 text-[13px] font-semibold underline"
                      >
                        Try again
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {!error && loading && (
                <div className="space-y-3" aria-busy="true">
                  {[1, 2, 3, 4].map((item) => (
                    <div
                      key={item}
                      className="animate-pulse rounded-xl border border-line-default bg-white p-4 sm:p-5"
                    >
                      <div className="flex gap-3">
                        <div className="h-10 w-10 shrink-0 rounded-lg bg-surface-muted" />

                        <div className="flex-1">
                          <div className="h-5 w-2/3 rounded bg-surface-muted" />
                          <div className="mt-3 h-4 w-1/2 rounded bg-surface-muted" />
                        </div>
                      </div>

                      <div className="mt-5 h-4 w-full rounded bg-surface-muted" />
                      <div className="mt-2 h-4 w-4/5 rounded bg-surface-muted" />
                    </div>
                  ))}
                </div>
              )}

              {isLoggedIn && applicationStatusError && (
                <div
                  role="alert"
                  className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-status-warning/20 bg-status-warning-light px-4 py-3 text-[13px] text-status-warning"
                >
                  <span className="min-w-0 break-words">
                    Application status could not be checked:{" "}
                    {applicationStatusError}
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadApplicationStatuses()}
                    className="font-semibold underline"
                  >
                    Try again
                  </button>
                </div>
              )}

              {!error && !loading && visibleJobs.length === 0 && (
                <div className="rounded-xl border border-line-default bg-white px-5 py-12 text-center shadow-sm sm:px-6 sm:py-14">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-light text-brand-primary">
                    <Search size={26} />
                  </span>

                  <h3 className="mt-4 text-base font-semibold text-content-primary sm:text-lg">
                    {gps ? "No nearby jobs match your search" : "No jobs match your search"}
                  </h3>

                  <p className="mx-auto mt-2 max-w-sm text-[13px] leading-6 text-content-muted">
                    {gps ? "No matching published jobs with GPS coordinates were found. Try a larger radius or remove filters. Jobs posted without GPS can still be found using manual search." : savedOnly && savedIds.length === 0
                      ? "You have not saved any jobs yet. Tap Save on a job to keep it here."
                      : serverPincode
                        ? `No jobs were found for pincode ${serverPincode}. Try a nearby pincode or remove the filter.`
                        : "Try a shorter keyword, remove a filter, or search a nearby area."}
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      clearFilters();
                      runSearch("");
                    }}
                    className="mt-5 rounded-lg bg-brand-primary px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-brand-hover"
                  >
                    Show all jobs
                  </button>
                </div>
              )}

              {gps && showMap && !error && !loading && (
                <div className="relative isolate overflow-hidden rounded-xl border border-line-default bg-white p-3 shadow-sm">
                  <p className="mb-2 text-sm font-semibold text-content-primary">
                    Nearby jobs map · {mapJobs.length} of {visibleJobs.length} jobs mapped
                    {mapLocations.length > 0 &&
                      ` · ${mapLocations.length} map location${mapLocations.length === 1 ? "" : "s"}`}
                  </p>
                  <p className="mb-3 text-xs text-content-muted">
                    Blue: your location · Orange: job location · Search radius: {radiusKm} km
                  </p>
                  <MapContainer center={[gps.latitude, gps.longitude]} zoom={12}
                    scrollWheelZoom={false} style={{ height: "min(450px, 65vh)", width: "100%", borderRadius: 12 }}>
                    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    <NearbyMapBounds latitude={gps.latitude} longitude={gps.longitude} radiusKm={radiusKm} />
                    <Circle center={[gps.latitude, gps.longitude]} radius={radiusKm * 1000}
                      pathOptions={{ color: "#2563eb", fillOpacity: 0.06, interactive: false }} />
                    <CircleMarker center={[gps.latitude, gps.longitude]} radius={12}
                      pathOptions={{ color: "#2563eb", fillColor: "#2563eb", fillOpacity: 0.85 }}>
                      <Popup>Your current location</Popup>
                    </CircleMarker>
                    {mapLocations.map(({ jobs: jobsAtLocation, latitude, longitude }) => (
                      <Marker
                        key={`${latitude.toFixed(5)},${longitude.toFixed(5)}`}
                        position={[latitude, longitude]}
                        icon={createJobMarkerIcon(jobsAtLocation.length)}
                        title={`${jobsAtLocation.length} job${jobsAtLocation.length === 1 ? "" : "s"} at this location`}
                      >
                        <Tooltip permanent direction="right" opacity={1} offset={[5, 0]}>
                          <span className="text-[12px] font-semibold text-[#10324D]">
                            {jobsAtLocation.length === 1
                              ? jobsAtLocation[0].job_title
                              : `${jobsAtLocation.length} jobs`}
                          </span>
                        </Tooltip>
                        <Popup>
                          <div className="max-h-64 min-w-48 space-y-3 overflow-y-auto">
                            {jobsAtLocation.map((job) => (
                              <div key={job.id} className="border-b border-slate-200 pb-2 last:border-b-0 last:pb-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <strong>{job.job_title}</strong>
                                  <VerifiedJobBadge job={job} />
                                </div>
                                <p>{job.address}</p>
                                <p>{formatSalary(job).amount} {formatSalary(job).period}</p>
                                {job.distance_km != null && <p>{job.distance_km} km away</p>}
                                <button type="button" className="font-semibold text-brand-primary underline" onClick={() => setSelectedJob(job)}>Quick view</button>
                                <span> · </span><Link to={`/job/${job.id}`}>View job</Link>
                              </div>
                            ))}
                          </div>
                        </Popup>
                      </Marker>
                    ))}
                  </MapContainer>
                  {mapJobs.length < visibleJobs.length && <p className="mt-2 text-xs text-content-muted">Some jobs have no valid coordinates. Switch to List to see all results.</p>}
                </div>
              )}

              {!(gps && showMap) && !error && !loading && pagedJobs.length > 0 && (
                <ul className="space-y-2 sm:space-y-3">
                  {pagedJobs.map((job, index) => {
                    const salary = formatSalary(job);
                    const deadline = deadlineLabel(job.application_deadline);
                    const saved = savedIds.includes(job.id);
                    const closed = isDeadlineExpired(job.application_deadline);
                    const applied = appliedJobIds.has(job.id);
                    const applicantCount = getApplicantCount(job);
                    const showEarly =
                      (applicantCount === 0 || applicantCount === null) &&
                      isEarlyApplicant(job.created_at) &&
                      !closed;

                    return (
                      <Fragment key={job.id}>
                        <li>
                          <article
                            className={`relative overflow-hidden rounded-xl border bg-white px-2.5 py-2 shadow-sm transition hover:shadow-md sm:px-4 sm:py-2.5 ${
                              closed
                                ? "border-line-default opacity-75"
                                : job.is_urgent
                                  ? "border-employer-primary/40 hover:border-brand-orange"
                                  : job.is_featured
                                    ? "border-status-warning/30 hover:border-status-warning/50"
                                    : "border-line-default hover:border-brand-primary/40"
                            }`}
                          >
                            {(job.is_urgent || job.is_featured) && (
                              <div
                                className={`-mx-2.5 -mt-2 mb-1.5 flex flex-wrap items-center gap-2 border-b px-2.5 py-1 sm:-mx-4 sm:-mt-2.5 sm:px-4 ${
                                  job.is_urgent
                                    ? "border-employer-primary/20 bg-employer-light"
                                    : "border-status-warning/20 bg-status-warning-light"
                                }`}
                              >
                                {job.is_urgent && (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-employer-primary px-2.5 py-0.5 text-[11px] font-bold text-white">
                                    <Zap size={12} />
                                    Urgent hiring
                                  </span>
                                )}

                                {job.is_featured && (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-status-warning px-2.5 py-0.5 text-[11px] font-bold text-white">
                                    <Star size={12} />
                                    Featured job
                                  </span>
                                )}
                              </div>
                            )}

                            {/* title row */}
                            <div className="flex min-w-0 items-start gap-1 sm:gap-2">
                              <span className="flex h-7 w-7 shrink-0 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-line-default bg-surface-page text-xs font-semibold text-brand-dark">
                                {job.job_title.slice(0, 1).toUpperCase()}
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 sm:gap-x-2 sm:gap-y-1">
                                  <Link
                                    to={`/job/${job.id}`}
                                    className="break-words text-sm font-semibold leading-5 text-content-primary hover:text-brand-hover hover:underline sm:text-[15px]"
                                  >
                                    {job.job_title}
                                  </Link>

                                  <VerifiedJobBadge job={job} />

                                  {showEarly && (
                                    <span className="rounded bg-status-success-light px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-status-success">
                                      Early applicant
                                    </span>
                                  )}
                                </div>

                                <p className="mt-0.5 text-xs leading-4 text-content-muted">
                                  {formatDuration(job.job_duration)}
                                  {typeof job.distance_km === "number" && ` · ${job.distance_km.toFixed(2)} km away`}
                                  {job.external_apply && " · Company website application"}
                                  {job.created_at
                                    ? ` · Posted ${timeAgo(job.created_at)}`
                                    : ""}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleSave(job.id)}
                                aria-label={
                                  saved ? "Remove saved job" : "Save job"
                                }
                                className={`-mr-1.5 -mt-1 shrink-0 rounded-full p-2 sm:hidden ${
                                  saved
                                    ? "text-brand-primary"
                                    : "text-content-muted hover:bg-surface-muted"
                                }`}
                              >
                                {saved ? (
                                  <BookmarkCheck size={20} />
                                ) : (
                                  <Bookmark size={20} />
                                )}
                              </button>
                            </div>

                            {/* key details: aligned 2-column grid */}
                            <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[12px] leading-4 text-content-secondary sm:gap-x-3">
                              <div className="flex min-w-0 items-start gap-1 sm:gap-2 font-semibold text-content-primary">
                                <IndianRupee
                                  size={15}
                                  className="mt-0.5 shrink-0 text-content-muted"
                                />
                                <span className="min-w-0">
                                  <NumericValue>
                                    {salary.amount.replace("₹", "")}
                                  </NumericValue>

                                  {salary.period && (
                                    <span className="ml-1.5 font-normal text-content-muted">
                                      {salary.period}
                                    </span>
                                  )}
                                </span>
                              </div>

                              <div className="flex min-w-0 items-start gap-1 sm:gap-2">
                                <MapPin
                                  size={15}
                                  className="mt-0.5 shrink-0 text-content-muted"
                                />
                                <span className="line-clamp-1 min-w-0 break-words sm:line-clamp-2">
                                  {job.address || "Location not specified"}
                                  {job.pincode ? `, ${job.pincode}` : ""}
                                </span>
                              </div>

                              <div className="flex min-w-0 items-start gap-1 sm:gap-2">
                                <UserRound
                                  size={15}
                                  className="mt-0.5 shrink-0 text-content-muted"
                                />
                                <span className="min-w-0">
                                  {job.experience_level_name || "Any experience"}
                                </span>
                              </div>

                              <div className="flex min-w-0 items-start gap-1 sm:gap-2">
                                <Users
                                  size={15}
                                  className="mt-0.5 shrink-0 text-content-muted"
                                />
                                <span className="min-w-0">
                                  <NumericValue>
                                    {job.number_of_vacancies}
                                  </NumericValue>{" "}
                                  opening
                                  {job.number_of_vacancies === 1 ? "" : "s"}
                                </span>
                              </div>
                            </div>

                            <ExpandableJobDescription text={job.job_description} />

                            {/* badges */}
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 sm:gap-x-2 sm:gap-y-1">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] sm:px-2 sm:text-[11px] font-medium ${
                                  job.resume_required
                                    ? "bg-status-warning-light text-status-warning"
                                    : "bg-surface-muted text-content-secondary"
                                }`}
                              >
                                <FileText size={12} />
                                Resume {job.resume_required ? "required" : "optional"}
                              </span>

                              {applicantCount !== null && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] sm:px-2 sm:text-[11px] font-medium text-content-secondary">
                                  <Users size={12} />
                                  <ApplicantsText count={applicantCount} />
                                </span>
                              )}

                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-medium sm:ml-auto sm:text-[11px] ${deadline.tone}`}
                              >
                                <CalendarDays size={12} />
                                {deadline.text}
                              </span>
                            </div>

                            {/* footer actions */}
                            <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-line-default pt-1.5">
                              <button
                                type="button"
                                onClick={() => toggleSave(job.id)}
                                className={`hidden h-8 items-center gap-1.5 text-xs font-semibold sm:inline-flex ${
                                  saved
                                    ? "text-brand-hover"
                                    : "text-content-muted hover:text-brand-dark"
                                }`}
                              >
                                {saved ? (
                                  <BookmarkCheck size={17} />
                                ) : (
                                  <Bookmark size={17} />
                                )}
                                {saved ? "Saved" : "Save"}
                              </button>

                              <div className="flex w-full gap-1.5 sm:w-auto sm:gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedJob(job)}
                                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-white px-2 text-xs font-semibold sm:px-3 text-content-secondary hover:border-brand-primary/40 hover:bg-brand-light hover:text-brand-hover sm:flex-none"
                                >
                                  <Eye size={15} />
                                  Quick view
                                </button>

                                {applied || applicationStatusLoading ? (
                                  <button
                                    type="button"
                                    disabled
                                    className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold sm:px-3 sm:flex-none ${
                                      applied
                                        ? "border-status-success/20 bg-status-success-light text-status-success"
                                        : "border-line-default bg-surface-muted text-content-muted"
                                    }`}
                                  >
                                    {applied && <CheckCircle2 size={15} />}
                                    {applied ? "Applied" : "Checking..."}
                                  </button>
                                ) : (
                                  <Link
                                    to={`/job/${job.id}`}
                                    className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold sm:px-3 text-white sm:flex-none ${
                                      closed
                                        ? "bg-content-muted"
                                        : "bg-brand-primary hover:bg-brand-hover"
                                    }`}
                                  >
                                    {closed ? "View job" : job.external_apply ? <><span className="sm:hidden">Apply on company site</span><span className="hidden sm:inline">Apply on company site</span></> : "View & apply"}
                                    <ArrowRight size={15} />
                                  </Link>
                                )}
                              </div>
                            </div>
                          </article>
                        </li>

                        {/* sign-up card after the 4th job */}
                        {index === 3 && !isLoggedIn && (
                          <li>
                            <div className="rounded-xl border border-brand-light bg-gradient-to-r from-brand-light to-white p-4 sm:p-5">
                              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
                                <div className="max-w-md">
                                  <h3 className="text-sm font-semibold text-content-primary sm:text-base">
                                    Want to apply to these jobs?
                                  </h3>

                                  <ul className="mt-2.5 space-y-1.5 text-[13px] text-content-secondary">
                                    <li className="flex items-center gap-2">
                                      <CheckCircle2
                                        size={16}
                                        className="shrink-0 text-status-success"
                                      />
                                      Apply in a few taps
                                    </li>
                                    <li className="flex items-center gap-2">
                                      <CheckCircle2
                                        size={16}
                                        className="shrink-0 text-status-success"
                                      />
                                      Track every application
                                    </li>
                                    <li className="flex items-center gap-2">
                                      <CheckCircle2
                                        size={16}
                                        className="shrink-0 text-status-success"
                                      />
                                      One account to apply and post jobs
                                    </li>
                                  </ul>
                                </div>

                                <Link
                                  to="/login"
                                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-primary px-6 text-[13px] font-semibold text-white hover:bg-brand-hover"
                                >
                                  Login or sign up
                                  <ArrowRight size={16} />
                                </Link>
                              </div>
                            </div>
                          </li>
                        )}

                        {/* ad between jobs, only where the side column is hidden */}
                        {(index === 2 || index === 7) && (
                          <li className="xl:hidden">
                            <AdCard ad={ADS[index === 2 ? 0 : 1]} compact />
                          </li>
                        )}
                      </Fragment>
                    );
                  })}
                </ul>
              )}

              {!(gps && showMap) && !error && !loading && visibleJobs.length > 0 && (
                <>
                  <p className="mt-5 text-center text-xs text-content-muted sm:text-[13px]">
                    Showing{" "}
                    <NumericValue>
                      {firstIndex + 1}–
                      {Math.min(firstIndex + PAGE_SIZE, visibleJobs.length)}
                    </NumericValue>{" "}
                    of <NumericValue>{visibleJobs.length}</NumericValue> jobs
                  </p>

                  <Pagination
                    page={currentPage}
                    totalPages={totalPages}
                    onChange={goToPage}
                  />
                </>
              )}
            </div>
          </div>

          {/* RIGHT: ADS */}
          <aside
            aria-label="Advertisements"
            className="sticky top-4 hidden w-72 shrink-0 space-y-4 xl:block"
          >
            {ADS.map((ad) => (
              <AdCard key={ad.id} ad={ad} />
            ))}

            <div className="rounded-xl border border-status-warning/20 bg-status-warning-light p-4">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-status-warning">
                <ShieldAlert size={17} className="shrink-0" />
                Stay safe
              </p>

              <p className="mt-2 text-xs leading-5 text-status-warning/80">
                Never pay money to get a job. If a job post asks you for
                payment, do not apply and report it to us.
              </p>
            </div>
          </aside>
        </div>
      </section>

      {/* LOGIN BANNER (only when logged out) */}
      {!isLoggedIn && !loading && !error && visibleJobs.length > 0 && (
        <section className="mx-auto max-w-7xl px-3 pb-10 sm:px-4">
          <div className="flex flex-col gap-4 rounded-xl bg-brand-dark p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-start gap-3">
              <BriefcaseBusiness
                size={22}
                className="mt-0.5 shrink-0 text-brand-orange"
              />

              <div>
                <p className="text-sm font-semibold sm:text-base">Ready to apply?</p>

                <p className="mt-1 text-[13px] text-brand-light">
                  Log in to apply and track your applications.
                </p>
              </div>
            </div>

            <Link
              to="/login"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-employer-primary px-5 text-[13px] font-semibold text-white hover:bg-employer-dark"
            >
              <CheckCircle2 size={17} />
              Login to apply
            </Link>
          </div>
        </section>
      )}

      {/* MOBILE FILTER DRAWER */}
      {showFilters && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filters"
          className="fixed inset-0 z-50 lg:hidden"
        >
          <button
            type="button"
            aria-label="Close filters"
            onClick={() => setShowFilters(false)}
            className="absolute inset-0 bg-brand-dark/50"
          />

          <div className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-2xl bg-white">
            <div className="flex items-center justify-between border-b border-line-default px-4 py-3.5">
              <h2 className="text-base font-semibold text-content-primary">
                Filters
              </h2>

              <button
                type="button"
                onClick={() => setShowFilters(false)}
                aria-label="Close filters"
                className="-mr-1 rounded-full p-2 text-content-muted hover:bg-surface-muted"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4">
              {renderFilters("mobile")}
            </div>

            <div className="flex gap-3 border-t border-line-default p-4">
              <button
                type="button"
                onClick={clearFilters}
                className="h-11 flex-1 rounded-lg border border-line-default text-[13px] font-semibold text-content-secondary"
              >
                Clear all
              </button>

              <button
                type="button"
                onClick={() => setShowFilters(false)}
                className="h-11 flex-1 rounded-lg bg-brand-primary text-[13px] font-semibold text-white"
              >
                Show <NumericValue>{visibleJobs.length}</NumericValue> job
                {visibleJobs.length === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK VIEW (bottom sheet on phones, side panel on larger screens) */}
      {selectedJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedJob.job_title}
          className="fixed inset-0 z-50"
        >
          <button
            type="button"
            aria-label="Close job details"
            onClick={() => setSelectedJob(null)}
            className="absolute inset-0 bg-brand-dark/30"
          />

          <div className="absolute inset-x-0 bottom-0 h-[88vh] overflow-hidden rounded-t-2xl bg-white sm:inset-x-auto sm:right-0 sm:top-0 sm:h-full sm:w-[28rem] sm:rounded-none">
            <JobDetail
              job={selectedJob}
              saved={savedIds.includes(selectedJob.id)}
              applied={appliedJobIds.has(selectedJob.id)}
              applicationStatusLoading={applicationStatusLoading}
              onToggleSave={() => toggleSave(selectedJob.id)}
              onCopyLink={() => void copyLink(selectedJob.id)}
              onClose={() => setSelectedJob(null)}
            />
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4"
        >
          <div className="rounded-full bg-brand-dark px-5 py-2.5 text-[13px] font-medium text-white shadow-lg">
            {toast}
          </div>
        </div>
      )}
    </main>
  );
}