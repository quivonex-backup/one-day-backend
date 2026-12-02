import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link, useNavigate } from "react-router";
import axios from "axios";
import {
  ArrowRight,
  ArrowUp,
  Bookmark,
  BookmarkCheck,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  UsersRound,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
  UserRound,
  ClipboardCheck,
  Plus,
  Calculator,
  Loader2,
  CreditCard,
  Star,
  TrendingUp,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

import api from "../../services/api";
import NumericValue from "../../components/common/NumericValue";
import SEO, { getSiteUrl } from "../../components/common/SEO";

// ==========================================
// TYPES
// ==========================================

interface Job {
  id?: number;
  job_title?: string;
  job_description?: string;
  job_category: number | null;
  address?: string;
  pincode?: string;
  job_duration?: string;
  salary_type?: string;
  daily_wage?: string | number | null;
  minimum_salary?: string | number | null;
  maximum_salary?: string | number | null;
  created_at?: string;
  is_featured: boolean;
  is_urgent: boolean;
}

interface Option {
  id: number;
  name: string;
  is_active?: boolean;
}

interface RankedCategory extends Option {
  count: number;
}

interface ApiResult<T> {
  success: boolean;
  message?: string;
  data: T;
}

type CardVariant = "default" | "featured" | "urgent";

// ==========================================
// EXISTING HOME IMAGES
// ==========================================

const images = {
  background: "/images/Home/herobackground.png",
  construction: "/images/Home/constructionworker.png",
  cleaning: "/images/Home/cleaningworker.png",
  delivery: "/images/Home/deliveryworker.png",
};

const faqItems = [
  {
    question: "Do I need separate accounts to apply and post jobs?",
    answer:
      "No. Use one account and the same profile to apply for jobs and create job posts.",
  },
  {
    question: "How do I log in?",
    answer:
      "Open Login, choose email or mobile OTP, and enter the verification code you receive.",
  },
  {
    question: "When will my job become visible?",
    answer:
      "New job posts are sent for admin approval. Approved, published jobs appear in the public job listings.",
  },
  {
    question: "Can I apply to my own job?",
    answer:
      "No. You can manage your own job posts and review their applicants, but you cannot apply to those jobs.",
  },
  {
    question: "Where can I track my applications?",
    answer:
      "Open My Applications to view application statuses. Job posters can review applicants through their account navigation.",
  },
];

// How many categories are visible before the user asks for more
// (Naukri / Foundit show only a short, popular list + "View all").
const POPULAR_GRID_LIMIT = 10;
// Latest / Featured / Urgent sections each show the newest 10 jobs.
const LATEST_JOBS_LIMIT = 10;
const SHOWCASE_JOBS_LIMIT = 10;
// Category filter chips shown above the Latest Jobs row.
const FILTER_CHIP_LIMIT = 6;
// Quick daily-rate presets for the earnings calculator.
const RATE_PRESETS = [500, 700, 1000, 1500];

// Same key as the Find Jobs page, so saved jobs match on both pages.
const SAVED_KEY = "oneday:saved-jobs";

// ==========================================
// HELPERS
// ==========================================

function money(
  value: string | number | null | undefined,
): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return null;
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return (
      error.response?.data?.message ||
      error.response?.data?.detail ||
      (error.code === "ERR_NETWORK"
        ? "Unable to connect. Please try again."
        : error.message)
    );
  }

  return error instanceof Error
    ? error.message
    : "Unable to load data.";
}

function readSavedIds(): number[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];

    return Array.isArray(parsed)
      ? parsed.filter((item): item is number => typeof item === "number")
      : [];
  } catch {
    return [];
  }
}

function writeSavedIds(ids: number[]): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(ids));
  } catch {
    // Browser storage may be unavailable.
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// Counts from 0 up to `target` once, when `active` becomes true.
function useCountUp(target: number, active: boolean, duration = 900): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!active) {
      setValue(0);
      return;
    }

    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }

    let frame = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);

      setValue(Math.round(target * eased));

      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [target, active, duration]);

  return value;
}

// Advertisement placements intentionally reserve space but do not load an ad.
// Replace the inner placeholder with your approved ad component or creative
// after the required ad-network setup and consent checks are complete.
// Desktop leaderboard: 970 x 90 or 728 x 90, responsive/mobile: 320 x 100.
function AdPlacement({
  format = "leaderboard",
  slot,
}: {
  format?: "leaderboard" | "rectangle";
  slot: string;
}) {
  return (
    <div
      data-ad-slot={slot}
      role="complementary"
      aria-label="Advertisement space"
      className={`flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-line-default bg-surface-page/80 px-4 text-center ${
        format === "leaderboard"
          ? "min-h-[100px] sm:min-h-[115px]"
          : "min-h-[230px] sm:min-h-[270px]"
      }`}
    >
      <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-content-muted">
        Advertisement
      </span>
      <span className="mt-1 text-xs text-content-muted">
        Reserved sponsored placement
      </span>
    </div>
  );
}

function displaySalary(job: Job): string {
  if (job.salary_type === "NEGOTIABLE") return "Negotiable";
  const amount = job.salary_type === "DAILY"
    ? job.daily_wage
    : job.maximum_salary || job.minimum_salary;
  const formatted = money(amount);
  if (!formatted) return "Salary not specified";
  return `${formatted}${job.salary_type === "DAILY" ? "/day" : job.salary_type === "MONTHLY" ? "/month" : job.salary_type === "YEARLY" ? "/year" : ""}`;
}

function jobDurationLabel(value?: string): string {
  return ({ ONE_DAY: "One day", SHORT_TERM: "Short term", PART_TIME: "Part time", FULL_TIME: "Full time" } as Record<string, string>)[value || ""] || "Job opportunity";
}

// "2d ago" style label for job cards
function timeAgo(value?: string): string {
  if (!value) return "NA";

  const time = Date.parse(value);

  if (Number.isNaN(time)) return "NA";

  const minutes = Math.floor((Date.now() - time) / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);

  if (days < 30) return `${days}d ago`;

  return `${Math.floor(days / 30)}mo ago`;
}

// Soft tones for the letter tile on each job card
const tilePalette = [
  "bg-orange-50 text-orange-600",
  "bg-brand-light text-brand-primary",
  "bg-status-shortlisted-light text-status-shortlisted",
  "bg-status-success-light text-status-success",
  "bg-status-info-light text-status-info",
];

// ==========================================
// SEARCH VALIDATION
// ==========================================

const SEARCH_TEXT_PATTERN =
  /^[\p{L}\p{M}\p{N}\s&.,'()/#:+-]+$/u;

const LOCATION_TEXT_PATTERN =
  /^[\p{L}\p{M}\p{N}\s,.'()/#-]+$/u;

const PINCODE_REGEX = /^[1-9]\d{5}$/;

function getLiveSearchError(
  keywordValue: string,
  locationValue: string,
): string {
  const keyword = keywordValue.trim();
  const place = locationValue.trim();

  if (keyword) {
    if (keyword.length < 2) {
      return "Job title or keyword must contain at least 2 characters.";
    }

    if (!SEARCH_TEXT_PATTERN.test(keyword)) {
      return "Job title contains unsupported characters.";
    }
  }

  if (place && /^\d+$/.test(place) && !PINCODE_REGEX.test(place)) {
    return "PIN code must contain exactly 6 digits.";
  }

  if (place && !/^\d+$/.test(place) && !LOCATION_TEXT_PATTERN.test(place)) {
    return "Location contains unsupported characters.";
  }

  return "";
}

// ==========================================
// STAT TILE (number counts up once when data is ready)
// ==========================================

function StatTile({
  label,
  value,
}: {
  label: string;
  value: number | null;
}) {
  const animated = useCountUp(value ?? 0, value !== null);

  return (
    <div className="rounded-xl bg-brand-light/70 p-4 transition hover:-translate-y-0.5 hover:bg-brand-light">
      <p className="text-xl font-semibold text-brand-primary">
        {value === null ? "—" : <NumericValue>{animated}</NumericValue>}
      </p>
      <p className="mt-2 text-xs font-semibold text-content-muted">{label}</p>
    </div>
  );
}

// ==========================================
// JOB CARD (used by Latest, Featured and Urgent rows)
// ==========================================

function JobCard({
  job,
  index,
  variant,
  categoryName,
  saved,
  onToggleSave,
}: {
  job: Job;
  index: number;
  variant: CardVariant;
  categoryName?: string;
  saved: boolean;
  onToggleSave: (id: number) => void;
}) {
  const id = job.id as number;

  const tile =
    variant === "featured"
      ? "bg-status-warning-light text-status-warning"
      : variant === "urgent"
        ? "bg-orange-50 text-orange-600"
        : tilePalette[index % tilePalette.length];

  const frame =
    variant === "featured"
      ? "border-status-warning/25 border-t-4 border-t-status-warning hover:shadow-[0_10px_28px_rgba(245,158,11,0.2)]"
      : variant === "urgent"
        ? "border-orange-600/25 border-t-4 border-t-orange-600 hover:shadow-[0_10px_28px_rgba(234,88,12,0.2)]"
        : "border-line-default hover:border-brand-primary/25 hover:shadow-[0_10px_28px_rgba(16,38,75,0.12)]";

  return (
    <article
      className={`group relative flex w-[250px] shrink-0 snap-start flex-col rounded-xl border bg-white p-4 shadow-[0_2px_12px_rgba(16,38,75,0.05)] transition hover:-translate-y-1 sm:w-[280px] ${frame}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-xl text-xl font-semibold ${tile}`}
          aria-hidden="true"
        >
          {(job.job_title ?? "J").trim().charAt(0).toUpperCase()}
        </span>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-content-muted">
            {timeAgo(job.created_at)}
          </span>

          <button
            type="button"
            onClick={() => onToggleSave(id)}
            aria-pressed={saved}
            aria-label={saved ? "Remove saved job" : "Save job"}
            className={`relative z-10 -mr-1.5 flex h-8 w-8 items-center justify-center rounded-full transition active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary ${
              saved
                ? "bg-brand-light text-brand-primary"
                : "text-content-muted hover:bg-surface-muted hover:text-content-secondary"
            }`}
          >
            {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
          </button>
        </div>
      </div>

      <h3 className="mt-4 text-[14px] font-semibold leading-5 text-brand-dark transition group-hover:text-brand-primary">
        {/* Stretched link: the whole card opens the job, the save button stays separate */}
        <Link
          to={`/job/${id}`}
          className="line-clamp-2 outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-brand-primary"
        >
          {job.job_title}
        </Link>
      </h3>

      <div className="mt-1 flex min-w-0 items-center gap-2 text-sm text-content-muted">
        <span className="truncate">
          {categoryName || "Job opportunity"}
        </span>

        {job.is_urgent && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-600">
            <Zap size={10} />
            Urgent
          </span>
        )}

        {job.is_featured && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-status-warning-light px-1.5 py-0.5 text-[10px] font-semibold text-status-warning">
            <Star size={10} />
            Featured
          </span>
        )}
      </div>

      <div className="mt-auto space-y-2 pt-3 text-sm text-content-secondary">
        <div className="flex min-w-0 items-center gap-2">
          <MapPin size={16} className="shrink-0 text-content-muted" />
          <span className="truncate">
            {job.address || job.pincode || "Location not specified"}
          </span>
        </div>

        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-2">
            <BriefcaseBusiness
              size={16}
              className="shrink-0 text-content-muted"
            />
            <span className="truncate">
              {jobDurationLabel(job.job_duration)}
            </span>
          </span>

          <span className="shrink-0 text-xs font-bold text-brand-dark">
            {displaySalary(job)}
          </span>
        </div>
      </div>
    </article>
  );
}

// ==========================================
// JOBS CAROUSEL (arrows, drag to scroll, progress bar)
// ==========================================

function JobsCarousel({
  jobs,
  variant,
  categoryNameById,
  savedIds,
  onToggleSave,
}: {
  jobs: Job[];
  variant: CardVariant;
  categoryNameById: Map<number, string>;
  savedIds: number[];
  onToggleSave: (id: number) => void;
}) {
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startLeft: 0,
  });

  const [canScroll, setCanScroll] = useState({ left: false, right: false });
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);

  const updateArrows = useCallback(() => {
    const element = carouselRef.current;

    if (!element) return;

    const maxScroll = element.scrollWidth - element.clientWidth;

    setCanScroll({
      left: element.scrollLeft > 4,
      right: element.scrollLeft + element.clientWidth < element.scrollWidth - 4,
    });

    setProgress(
      maxScroll > 0 ? Math.min(1, element.scrollLeft / maxScroll) : 0,
    );
  }, []);

  useEffect(() => {
    updateArrows();

    window.addEventListener("resize", updateArrows);

    return () => window.removeEventListener("resize", updateArrows);
  }, [updateArrows, jobs.length]);

  function scrollCarousel(direction: 1 | -1) {
    const element = carouselRef.current;

    if (!element) return;

    element.scrollBy({
      left: direction * element.clientWidth * 0.85,
      behavior: "smooth",
    });
  }

  // Mouse drag (touch devices already swipe natively)
  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;

    const element = carouselRef.current;

    if (!element) return;

    dragRef.current = {
      active: true,
      moved: false,
      startX: event.clientX,
      startLeft: element.scrollLeft,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const element = carouselRef.current;

    if (!drag.active || !element) return;

    const delta = event.clientX - drag.startX;

    if (!drag.moved && Math.abs(delta) > 6) {
      drag.moved = true;
      setDragging(true);
    }

    if (drag.moved) {
      element.scrollLeft = drag.startLeft - delta;
    }
  }

  function endDrag() {
    if (dragRef.current.active) {
      dragRef.current.active = false;
      setDragging(false);
    }
  }

  // A drag must not open the job under the cursor.
  function handleClickCapture(event: ReactMouseEvent<HTMLDivElement>) {
    if (dragRef.current.moved) {
      event.preventDefault();
      event.stopPropagation();
      dragRef.current.moved = false;
    }
  }

  return (
    <div className="relative">
      {canScroll.left && (
        <button
          type="button"
          aria-label="Scroll jobs left"
          onClick={() => scrollCarousel(-1)}
          className="absolute -left-2 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line-default bg-white text-content-secondary shadow-md transition hover:bg-brand-light hover:text-brand-primary active:scale-95 md:flex"
        >
          <ChevronLeft size={22} />
        </button>
      )}

      {canScroll.right && (
        <button
          type="button"
          aria-label="Scroll jobs right"
          onClick={() => scrollCarousel(1)}
          className="absolute -right-2 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line-default bg-white text-content-secondary shadow-md transition hover:bg-brand-light hover:text-brand-primary active:scale-95 md:flex"
        >
          <ChevronRight size={22} />
        </button>
      )}

      <div
        ref={carouselRef}
        onScroll={updateArrows}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={handleClickCapture}
        onDragStart={(event) => event.preventDefault()}
        className={`flex gap-4 overflow-x-auto px-1 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:cursor-grab ${
          dragging
            ? "cursor-grabbing select-none"
            : "snap-x snap-mandatory scroll-smooth"
        }`}
      >
        {jobs.map((job, index) => (
          <JobCard
            key={job.id}
            job={job}
            index={index}
            variant={variant}
            categoryName={
              job.job_category != null
                ? categoryNameById.get(Number(job.job_category))
                : undefined
            }
            saved={savedIds.includes(job.id as number)}
            onToggleSave={onToggleSave}
          />
        ))}

        <Link
          to="/find-jobs"
          className="flex w-[200px] shrink-0 snap-start flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-brand-primary/25 bg-brand-light/40 p-5 text-center text-sm font-bold text-brand-primary transition hover:bg-brand-light"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm">
            <ArrowRight size={20} />
          </span>
          View all jobs
        </Link>
      </div>

      {/* Scroll progress: only shown when there is more to scroll */}
      {(canScroll.left || canScroll.right) && (
        <div
          className="mx-auto mt-1 h-1 w-24 overflow-hidden rounded-full bg-surface-muted"
          aria-hidden="true"
        >
          <div
            className="h-full w-1/3 rounded-full bg-brand-primary transition-[margin] duration-150"
            style={{ marginLeft: `${progress * 66.6667}%` }}
          />
        </div>
      )}
    </div>
  );
}

// ==========================================
// FEATURED / URGENT SECTION
// ==========================================

const SHOWCASE: Record<
  "featured" | "urgent",
  {
    id: string;
    title: string;
    pill: string;
    noun: string;
    band: string;
    pillClass: string;
    Icon: LucideIcon;
    emptyTitle: string;
    postLabel: string;
  }
> = {
  featured: {
    id: "featured-jobs",
    title: "Featured Jobs",
    pill: "",
    noun: "featured",
    band: "border-status-warning-light bg-linear-to-b from-status-warning-light/70 via-white to-white",
    pillClass: "border-status-warning/25 bg-status-warning-light text-status-warning",
    Icon: Star,
    emptyTitle: "No featured jobs right now",
    postLabel: "Post a featured job",
  },
  urgent: {
    id: "urgent-jobs",
    title: "Urgent Jobs",
    pill: "Hiring now",
    noun: "urgent",
    band: "border-orange-50 bg-linear-to-b from-orange-50/70 via-white to-white",
    pillClass: "border-orange-600/25 bg-orange-50 text-orange-600",
    Icon: Zap,
    emptyTitle: "No urgent jobs right now",
    postLabel: "Post an urgent job",
  },
};

function ShowcaseSection({
  variant,
  jobs,
  totalCount,
  loading,
  error,
  categoryNameById,
  savedIds,
  onToggleSave,
}: {
  variant: "featured" | "urgent";
  jobs: Job[];
  totalCount: number;
  loading: boolean;
  error: boolean;
  categoryNameById: Map<number, string>;
  savedIds: number[];
  onToggleSave: (id: number) => void;
}) {
  // The Latest Jobs section already shows the loading error.
  if (error) return null;

  const config = SHOWCASE[variant];
  const Icon = config.Icon;
  // The star pill is removed from Featured; Urgent keeps "Hiring now".
  const showPill = variant === "urgent";

  return (
    <section
      id={config.id}
      className={`scroll-mt-28 border-y ${config.band}`}
    >
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
        <div className="relative text-center">
          {showPill && (
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${config.pillClass}`}
            >
              <Icon size={13} className="animate-pulse" />
              {config.pill}
            </span>
          )}

          <h2
            className={`${
              showPill ? "mt-3 " : ""
            }text-xl font-semibold text-brand-dark sm:text-2xl`}
          >
            {config.title}
          </h2>

          <p className="mt-2 text-sm font-semibold text-content-muted">
            {loading ? (
              "Loading jobs..."
            ) : jobs.length === 0 ? (
              `Latest ${SHOWCASE_JOBS_LIMIT} ${config.noun} jobs`
            ) : totalCount > jobs.length ? (
              <>
                Showing the latest{" "}
                <NumericValue>{jobs.length}</NumericValue> of{" "}
                <NumericValue>{totalCount}</NumericValue> {config.noun} jobs
              </>
            ) : (
              <>
                <NumericValue>{jobs.length}</NumericValue> {config.noun} job
                {jobs.length === 1 ? "" : "s"} available
              </>
            )}
          </p>

          {jobs.length > 0 && (
            <Link
              to="/find-jobs"
              className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-brand-primary hover:text-brand-primary md:absolute md:right-0 md:top-1/2 md:mt-0 md:-translate-y-1/2"
            >
              View all jobs
              <ArrowRight size={15} />
            </Link>
          )}
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="flex gap-4 overflow-hidden" aria-busy="true">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-[220px] w-[250px] shrink-0 animate-pulse rounded-2xl border border-line-default bg-surface-page sm:w-[280px]"
                />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-dashed border-line-strong bg-white/80 px-6 py-8 text-center">
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-full border ${config.pillClass}`}
              >
                <Icon size={22} />
              </span>

              <p className="mt-3 text-sm font-bold text-brand-dark">
                {config.emptyTitle}
              </p>

              <p className="mt-1 text-xs leading-5 text-content-muted">
                Be the first to stand out. Post a job and choose the{" "}
                {config.noun} option when you have plan credits.
              </p>

              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link
                  to="/contractor/post-job"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-orange-800 active:scale-[0.98]"
                >
                  <Plus size={15} />
                  {config.postLabel}
                </Link>

                <Link
                  to="/find-jobs"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line-default bg-white px-4 py-2 text-xs font-bold text-content-secondary transition hover:bg-surface-page"
                >
                  Browse all jobs
                </Link>
              </div>
            </div>
          ) : (
            <JobsCarousel
              jobs={jobs}
              variant={variant}
              categoryNameById={categoryNameById}
              savedIds={savedIds}
              onToggleSave={onToggleSave}
            />
          )}
        </div>
      </div>
    </section>
  );
}

// ==========================================
// HOME
// ==========================================

export default function Home() {
  const navigate = useNavigate();

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [searchError, setSearchError] = useState("");
  const [showSuggest, setShowSuggest] = useState(false);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryLoading, setCategoryLoading] = useState(true);

  const [error, setError] = useState("");
  const [categoryError, setCategoryError] = useState("");

  const [categoryRetry, setCategoryRetry] = useState(0);

  const [heroMode, setHeroMode] = useState<"find" | "hire">("find");

  const [journey, setJourney] =
    useState<"apply" | "post">("apply");

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [dailyRate, setDailyRate] = useState("");
  const [workingDays, setWorkingDays] = useState("20");

  // Category filter for the Latest Jobs row
  const [latestCategory, setLatestCategory] = useState<number | null>(null);

  // Toast + back-to-top
  const [toast, setToast] = useState("");
  const [showTop, setShowTop] = useState(false);

  // Saved jobs (shared with the Find Jobs page)
  const [savedIds, setSavedIds] = useState<number[]>(readSavedIds);

  function showToast(message: string) {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2200);
  }

  function toggleSave(id: number) {
    const alreadySaved = savedIds.includes(id);

    const next = alreadySaved
      ? savedIds.filter((item) => item !== id)
      : [...savedIds, id];

    setSavedIds(next);
    writeSavedIds(next);
    showToast(alreadySaved ? "Removed from saved jobs" : "Job saved");
  }

  useEffect(() => {
    return () => window.clearTimeout(toastTimer.current);
  }, []);

  // Show the back-to-top button after scrolling down
  useEffect(() => {
    function onScroll() {
      setShowTop(window.scrollY > 700);
    }

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Press "/" to jump to the job search box
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;

      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (searchInputRef.current) {
        event.preventDefault();
        searchInputRef.current.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // ========================================
  // LOAD PUBLISHED JOBS
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");

    void api
      .post<ApiResult<Job[]>>(
        "/jobs/search/",
        { keyword: "" },
        { signal: controller.signal },
      )
      .then((response) => {
        if (controller.signal.aborted) return;

        if (
          !response.data.success ||
          !Array.isArray(response.data.data)
        ) {
          throw new Error(
            response.data.message || "Unable to load jobs.",
          );
        }

        setJobs(response.data.data);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  // ========================================
  // LOAD CATEGORIES
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    setCategoryLoading(true);
    setCategoryError("");

    void api
      .post<ApiResult<Option[]>>(
        "/common/job-category/list/",
        {},
        { signal: controller.signal },
      )
      .then((response) => {
        if (controller.signal.aborted) return;

        if (
          !response.data.success ||
          !Array.isArray(response.data.data)
        ) {
          throw new Error(
            response.data.message ||
              "Unable to load categories.",
          );
        }

        setCategories(
          response.data.data.filter(
            (item) => item.is_active !== false,
          ),
        );
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setCategoryError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCategoryLoading(false);
        }
      });

    return () => controller.abort();
  }, [categoryRetry]);

  // ========================================
  // DYNAMIC COUNTS + RANKING
  // ========================================

  const categoryCounts = useMemo(() => {
    const counts = new Map<number, number>();

    jobs.forEach((job) => {
      if (job.job_category != null) {
        const id = Number(job.job_category);

        counts.set(id, (counts.get(id) || 0) + 1);
      }
    });

    return counts;
  }, [jobs]);

  // Categories sorted by number of published jobs (highest first).
  // Ties keep the original directory order.
  const rankedCategories = useMemo<RankedCategory[]>(() => {
    return categories
      .map((category, index) => ({
        category,
        index,
        count: categoryCounts.get(Number(category.id)) || 0,
      }))
      .sort((a, b) => b.count - a.count || a.index - b.index)
      .map(({ category, count }) => ({ ...category, count }));
  }, [categories, categoryCounts]);

  const maxCategoryCount = useMemo(
    () => Math.max(1, ...rankedCategories.map((item) => item.count)),
    [rankedCategories],
  );

  const countsReady = !loading && !error;

  // ---- Popular Work Categories: top 10 trending (most published jobs) ----
  const topCategories = rankedCategories.slice(0, POPULAR_GRID_LIMIT);

  // ---- Filter chips for Latest Jobs (only categories that have jobs) ----
  const chipCategories = useMemo(
    () =>
      rankedCategories
        .filter((category) => category.count > 0)
        .slice(0, FILTER_CHIP_LIMIT),
    [rankedCategories],
  );

  // ---- Live category suggestions for the hero search box ----
  const suggestions = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return [];

    return categories
      .filter((category) => category.name.toLowerCase().includes(keyword))
      .slice(0, 5);
  }, [search, categories]);

  // ---- Latest jobs ----
  const allValidJobs = useMemo(() => {
    const valid = jobs.filter((job) => job.id && job.job_title);

    return [...valid].sort((a, b) => {
      const first = a.created_at ? Date.parse(a.created_at) : NaN;
      const second = b.created_at ? Date.parse(b.created_at) : NaN;

      if (Number.isNaN(first) || Number.isNaN(second)) return 0;

      return second - first;
    });
  }, [jobs]);

  // Top 10 newest jobs, narrowed by the selected category chip
  const latestJobs = useMemo(() => {
    const pool =
      latestCategory === null
        ? allValidJobs
        : allValidJobs.filter(
            (job) =>
              job.job_category != null &&
              Number(job.job_category) === latestCategory,
          );

    return pool.slice(0, LATEST_JOBS_LIMIT);
  }, [allValidJobs, latestCategory]);

  // Featured and urgent jobs (already newest first), latest 10 of each
  const featuredAll = useMemo(
    () => allValidJobs.filter((job) => job.is_featured),
    [allValidJobs],
  );
  const urgentAll = useMemo(
    () => allValidJobs.filter((job) => job.is_urgent),
    [allValidJobs],
  );

  const featuredJobs = featuredAll.slice(0, SHOWCASE_JOBS_LIMIT);
  const urgentJobs = urgentAll.slice(0, SHOWCASE_JOBS_LIMIT);

  // Jobs added in the last 24 hours (for the "new jobs today" badge)
  const newTodayCount = useMemo(() => {
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;

    return allValidJobs.filter((job) => {
      const time = job.created_at ? Date.parse(job.created_at) : NaN;

      return !Number.isNaN(time) && time >= dayAgo;
    }).length;
  }, [allValidJobs]);

  const categoryNameById = useMemo(() => {
    const map = new Map<number, string>();

    categories.forEach((category) =>
      map.set(Number(category.id), category.name),
    );

    return map;
  }, [categories]);

  const estimate =
    Number(dailyRate) > 0 &&
    Number.isInteger(Number(workingDays)) &&
    Number(workingDays) > 0 &&
    Number(workingDays) <= 31
      ? Number(dailyRate) * Number(workingDays)
      : null;

  const sliderDays = Math.min(
    31,
    Math.max(1, Number.parseInt(workingDays, 10) || 1),
  );

  const steps =
    journey === "apply"
      ? [
          [
            "Create your account",
            "Log in with email or mobile OTP.",
          ],
          [
            "Explore published jobs",
            "Read the job requirements, pay and location.",
          ],
          [
            "Apply and track progress",
            "Follow your application from your dashboard.",
          ],
        ]
      : [
          [
            "Use your existing account",
            "Your shared profile works for job posting too.",
          ],
          [
            "Submit your job details",
            "Choose category, subcategory, pay and location.",
          ],
          [
            "Review and hire",
            "After approval, review applicants and manage hiring.",
          ],
        ];

  const activeLatestCategoryName =
    latestCategory !== null
      ? categoryNameById.get(latestCategory)
      : undefined;

  // ========================================
  // SEARCH / CATEGORY NAVIGATION
  // ========================================

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const keyword = search.trim();
    const place = location.trim();

    setSearchError("");
    setShowSuggest(false);

    // User must enter at least one field.
    if (!keyword && !place) {
      setSearchError(
        "Enter a job title, keyword, city, area, or 6-digit PIN code.",
      );
      return;
    }

    const validationError = getLiveSearchError(keyword, place);

    if (validationError) {
      setSearchError(validationError);
      return;
    }

    const params = new URLSearchParams();

    if (keyword) {
      params.set("search", keyword);
    }

    if (place) {
      params.set("location", place);
    }

    navigate(
      `/find-jobs${params.size ? `?${params}` : ""}`,
    );
  }

  function chooseCategory(id: number) {
    const category = categories.find((item) => item.id === id);
    if (!category) return;
    navigate(`/find-jobs?search=${encodeURIComponent(category.name)}`);
  }

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }

  return (
    <div className="overflow-x-clip bg-white text-brand-dark">
      <SEO
        title="One Day Job | Daily Work Jobs & Local Workers in Maharashtra"
        description="Find daily wage jobs near you or hire skilled local workers in Pune, Satara and across Maharashtra. Apply for jobs and track your work."
        canonicalPath="/"
        structuredData={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "One Day Job",
          url: getSiteUrl("/"),
          description: "One Day Job connects skilled workers and employers through local daily work opportunities across Maharashtra.",
        }}
      />
      {/* ====================================
          HERO
      ==================================== */}

      <section className="relative overflow-hidden bg-linear-to-br from-white via-surface-page to-brand-light">
        <div className="absolute -left-20 -top-36 h-80 w-80 rounded-full bg-brand-light" />

        {/* Reduced top spacing: pt-1 mobile, lg:pt-0 desktop (was pt-5 / lg:pt-6) */}
        <div className="relative mx-auto grid max-w-[1440px] items-center gap-4 px-5 pb-6 pt-1 sm:px-8 lg:grid-cols-2 lg:gap-0 lg:px-12 lg:pb-8 lg:pt-0">
          <div className="relative z-10 order-1 lg:order-1">
            <span className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1.5 text-[11px] font-semibold text-orange-600 sm:text-xs">
              <UsersRound size={16} />
              Local work, made easier
            </span>

            <h1 className="mt-3 max-w-2xl text-2xl font-bold leading-[1.2] tracking-tight text-brand-dark sm:text-3xl xl:text-[38px]">
              {heroMode === "find" ? (
                <>
                  Find Daily Work Jobs Near You{" "}
                  <span className="text-orange-600">in Maharashtra</span>
                </>
              ) : (
                <>
                  Find Daily Work Jobs Near You{" "}
                  <span className="text-orange-600">in Maharashtra</span>
                </>
              )}
            </h1>

            <p className="mt-3 max-w-xl text-[13px] leading-6 text-content-secondary sm:text-sm">
              {heroMode === "find"
                ? "Find work that works for you. Explore daily wage jobs in Pune, Satara and across Maharashtra, compare pay and location, and track your applications from one account."
                : "Hire local workers in Pune, Satara and Maharashtra. Post your work, review applications and manage hiring with the same account you already use."}
            </p>

            <div
              role="group"
              aria-label="Choose what you want to do"
              className="mt-4 inline-flex rounded-xl border border-brand-light bg-white p-1 shadow-sm"
            >
              {(
                [
                  ["find", "Find work", BriefcaseBusiness],
                  ["hire", "Hire workers", UsersRound],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={heroMode === value}
                  onClick={() => setHeroMode(value)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    heroMode === value
                      ? (value === "hire" ? "bg-orange-600 text-white shadow-sm" : "bg-brand-primary text-white shadow-sm")
                      : "text-content-secondary hover:bg-brand-light hover:text-brand-primary"
                  }`}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </div>

            {heroMode === "find" ? (
              <>
                <form
                  onSubmit={submit}
                  className="mt-3 rounded-xl border border-brand-light bg-white p-2 shadow-[0_8px_28px_rgba(20,65,120,0.08)] transition focus-within:border-brand-primary/25 focus-within:shadow-[0_8px_28px_rgba(37,99,235,0.18)]"
                >
                  <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <div className="relative min-w-0">
                      <label className="flex min-w-0 items-center gap-2 rounded-xl bg-surface-page px-3 transition focus-within:bg-brand-light/60">
                        <Search
                          size={18}
                          className="shrink-0 text-brand-primary"
                        />

                        <input
                          ref={searchInputRef}
                          aria-label="Job title or keyword"
                          autoComplete="off"
                          value={search}
                          onChange={(event) => {
                            const value = event.target.value;

                            setSearch(value);
                            setShowSuggest(true);
                            setSearchError(
                              getLiveSearchError(value, location),
                            );
                          }}
                          onFocus={() => setShowSuggest(true)}
                          onBlur={() => setShowSuggest(false)}
                          onKeyDown={(event) => {
                            if (event.key === "Escape") {
                              setShowSuggest(false);
                            }
                          }}
                          placeholder="Job title or keyword"
                          className="min-w-0 w-full bg-transparent py-3 text-[13px] outline-none"
                        />

                        {search ? (
                          <button
                            type="button"
                            aria-label="Clear job title"
                            onClick={() => {
                              setSearch("");
                              setSearchError(
                                getLiveSearchError("", location),
                              );
                              searchInputRef.current?.focus();
                            }}
                            className="shrink-0 rounded-full p-1 text-content-muted transition hover:bg-surface-muted hover:text-content-secondary"
                          >
                            <X size={14} />
                          </button>
                        ) : (
                          <kbd
                            aria-hidden="true"
                            className="hidden shrink-0 rounded border border-line-default bg-white px-1.5 py-0.5 text-[10px] font-semibold text-content-muted lg:inline"
                          >
                            /
                          </kbd>
                        )}
                      </label>

                      {showSuggest && suggestions.length > 0 && (
                        <ul className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-line-default bg-white py-1 shadow-lg">
                          {suggestions.map((category) => (
                            <li key={category.id}>
                              <button
                                type="button"
                                onMouseDown={(event) =>
                                  event.preventDefault()
                                }
                                onClick={() => {
                                  setSearch(category.name);
                                  setSearchError(
                                    getLiveSearchError(
                                      category.name,
                                      location,
                                    ),
                                  );
                                  setShowSuggest(false);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-content-secondary transition hover:bg-brand-light"
                              >
                                <BriefcaseBusiness
                                  size={14}
                                  className="shrink-0 text-brand-primary"
                                />
                                {category.name}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <label className="flex min-w-0 items-center gap-2 rounded-xl bg-surface-page px-3 transition focus-within:bg-orange-50/60">
                      <MapPin
                        size={18}
                        className="shrink-0 text-orange-600"
                      />

                      <input
                        aria-label="Address or PIN code"
                        value={location}
                        onChange={(event) => {
                          const value = event.target.value;

                          setLocation(value);
                          setSearchError(
                            getLiveSearchError(search, value),
                          );
                        }}
                        placeholder="City, area or PIN code"
                        className="min-w-0 w-full bg-transparent py-3 text-[13px] outline-none"
                      />

                      {location && (
                        <button
                          type="button"
                          aria-label="Clear location"
                          onClick={() => {
                            setLocation("");
                            setSearchError(
                              getLiveSearchError(search, ""),
                            );
                          }}
                          className="shrink-0 rounded-full p-1 text-content-muted transition hover:bg-surface-muted hover:text-content-secondary"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </label>

                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-brand-hover active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
                    >
                      <Search size={17} />
                      Search jobs
                    </button>
                  </div>
                </form>

                {searchError && (
                  <p
                    role="alert"
                    className="mt-2 px-1 text-xs font-medium text-status-danger"
                  >
                    {searchError}
                  </p>
                )}

                {rankedCategories.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-xs font-semibold text-content-muted">
                      Try a category:
                    </span>
                    {rankedCategories.slice(0, 4).map((category) => (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => chooseCategory(category.id)}
                        className="rounded-full border border-brand-light bg-white px-3 py-1.5 text-xs font-semibold text-brand-primary transition hover:border-brand-primary/25 hover:bg-brand-light active:scale-95"
                      >
                        {category.name}
                      </button>
                    ))}
                    <Link
                      to="/find-jobs"
                      className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-bold text-orange-600 hover:text-orange-600"
                    >
                      Browse all
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                )}
              </>
            ) : (
              <div className="mt-3 flex flex-col gap-4 rounded-2xl border border-orange-50 bg-white p-4 shadow-[0_12px_40px_rgba(20,65,120,0.08)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <p className="font-bold text-brand-dark">
                    Start with a clear job post
                  </p>
                  <p className="mt-1 text-[13px] leading-6 text-content-muted">
                    Add the role, location and pay. Review applications from your dashboard.
                  </p>
                </div>
                <Link
                  to="/contractor/post-job"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 font-bold text-white shadow-sm transition hover:bg-orange-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                >
                  <Plus size={18} />
                  Post a job
                  <ArrowRight size={17} />
                </Link>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-content-secondary">
              {[
                "One shared profile",
                "Apply and post jobs",
                "Track your progress",
              ].map((text) => (
                <span
                  key={text}
                  className="flex items-center gap-1.5"
                >
                  <CheckCircle2
                    size={15}
                    className="text-brand-primary"
                  />
                  {text}
                </span>
              ))}
            </div>
          </div>

          {/* Local work illustration */}

          <div className="relative order-2 mx-auto aspect-[6/5] w-full max-w-[520px] sm:max-w-[560px] lg:max-w-[620px] lg:order-2">
            <div className="absolute inset-[9%] rounded-full bg-brand-light" />

            <div
              className="absolute inset-0 bg-contain bg-center bg-no-repeat opacity-60"
              style={{
                backgroundImage: `url('${images.background}')`,
              }}
            />

            <img
              src={images.cleaning}
              alt="Cleaner ready for local jobs in Maharashtra"
              fetchPriority="high"
              className="absolute bottom-[8%] left-[1%] h-[65%] w-[39%] object-contain object-bottom"
            />

            <img
              src={images.delivery}
              alt="Delivery worker ready for local jobs in Maharashtra"
              fetchPriority="high"
              className="absolute bottom-[9%] right-0 h-[67%] w-[39%] object-contain object-bottom"
            />

            <img
              src={images.construction}
              alt="Construction worker ready for local jobs in Maharashtra"
              fetchPriority="high"
              className="absolute bottom-[2%] left-[25%] z-10 h-[84%] w-[50%] object-contain object-bottom"
            />

            <div className="absolute inset-x-0 bottom-0 z-20 h-[12%] bg-linear-to-t from-brand-light to-transparent" />

          </div>
        </div>
      </section>

      {/* RESERVED AD SLOT: after hero (leaderboard) */}
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
        <AdPlacement slot="home-after-hero" />
      </div>

      {/* ====================================
          URGENT JOBS (latest 10 urgent)
      ==================================== */}

      <ShowcaseSection
        variant="urgent"
        jobs={urgentJobs}
        totalCount={urgentAll.length}
        loading={loading}
        error={Boolean(error)}
        categoryNameById={categoryNameById}
        savedIds={savedIds}
        onToggleSave={toggleSave}
      />

      {/* ====================================
          FEATURED JOBS (latest 10 featured)
      ==================================== */}

      <ShowcaseSection
        variant="featured"
        jobs={featuredJobs}
        totalCount={featuredAll.length}
        loading={loading}
        error={Boolean(error)}
        categoryNameById={categoryNameById}
        savedIds={savedIds}
        onToggleSave={toggleSave}
      />

      {/* ====================================
          LATEST JOBS (top 10, horizontal carousel)
      ==================================== */}

      <section
        id="latest-jobs"
        className="mx-auto max-w-7xl scroll-mt-28 px-4 py-7 sm:px-6 sm:py-9"
      >
        <div className="relative text-center">
          {/* Fresh-jobs badge (inspired by dayonejobs.com) */}
          {countsReady && allValidJobs.length > 0 && (
            <span className="inline-flex items-center gap-2 rounded-full border border-status-success-light bg-status-success-light px-3 py-1 text-xs font-bold text-status-success">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-status-success opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-status-success" />
              </span>
              {newTodayCount > 0 ? (
                <>
                  <NumericValue>{newTodayCount}</NumericValue> new job
                  {newTodayCount === 1 ? "" : "s"} added today
                </>
              ) : (
                <>
                  <NumericValue>{allValidJobs.length}</NumericValue> job
                  {allValidJobs.length === 1 ? "" : "s"} available
                </>
              )}
            </span>
          )}

          <h2 className="mt-3 text-xl font-semibold text-brand-dark sm:text-2xl">
            Latest Jobs
          </h2>

          <p className="mt-2 text-sm font-semibold text-content-muted">
            {countsReady && allValidJobs[0]?.created_at && (
              <span className="font-normal text-content-muted">
                Latest job posted {timeAgo(allValidJobs[0].created_at)}
              </span>
            )}
          </p>

          {latestJobs.length > 0 && (
            <Link
              to={
                activeLatestCategoryName
                  ? `/find-jobs?search=${encodeURIComponent(activeLatestCategoryName)}`
                  : "/find-jobs"
              }
              className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-brand-primary hover:text-brand-primary md:absolute md:right-0 md:top-1/2 md:mt-0 md:-translate-y-1/2"
            >
              View all jobs
              <ArrowRight size={15} />
            </Link>
          )}
        </div>

        {/* Category filter chips */}
        {countsReady && chipCategories.length > 0 && (
          <div
            role="group"
            aria-label="Filter latest jobs by category"
            className="mt-5 flex flex-wrap items-center justify-center gap-2"
          >
            <button
              type="button"
              aria-pressed={latestCategory === null}
              onClick={() => setLatestCategory(null)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                latestCategory === null
                  ? "border-brand-primary bg-brand-primary text-white"
                  : "border-line-default bg-white text-content-secondary hover:border-brand-primary/25 hover:text-brand-primary"
              }`}
            >
              All
            </button>

            {chipCategories.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={latestCategory === category.id}
                onClick={() =>
                  setLatestCategory(
                    latestCategory === category.id ? null : category.id,
                  )
                }
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  latestCategory === category.id
                    ? "border-brand-primary bg-brand-primary text-white"
                    : "border-line-default bg-white text-content-secondary hover:border-brand-primary/25 hover:text-brand-primary"
                }`}
              >
                {category.name}
              </button>
            ))}

            {savedIds.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 text-xs font-semibold text-content-muted">
                <BookmarkCheck size={14} className="text-brand-primary" />
                <NumericValue>{savedIds.length}</NumericValue> saved
              </span>
            )}
          </div>
        )}

        <div className="relative mt-4">
          {loading ? (
            <div className="flex gap-4 overflow-hidden" aria-busy="true">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-[220px] w-[250px] shrink-0 animate-pulse rounded-2xl border border-line-default bg-surface-page sm:w-[280px]"
                />
              ))}
            </div>
          ) : error ? (
            <p className="rounded-xl border border-status-danger-light bg-status-danger-light p-4 text-xs text-status-danger">
              {error}
            </p>
          ) : latestJobs.length === 0 ? (
            latestCategory !== null ? (
              <div className="rounded-xl border border-line-default bg-white p-5 text-center text-[13px] text-content-muted">
                No jobs in {activeLatestCategoryName || "this category"} yet.{" "}
                <button
                  type="button"
                  onClick={() => setLatestCategory(null)}
                  className="font-semibold text-brand-primary hover:underline"
                >
                  Show all jobs
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-line-default bg-white p-5 text-center text-[13px] text-content-muted">
                No published jobs available right now.{" "}
                <Link
                  to="/find-jobs"
                  className="font-semibold text-brand-primary hover:underline"
                >
                  Browse jobs
                </Link>
              </div>
            )
          ) : (
            <JobsCarousel
              key={latestCategory ?? "all"}
              jobs={latestJobs}
              variant="default"
              categoryNameById={categoryNameById}
              savedIds={savedIds}
              onToggleSave={toggleSave}
            />
          )}
        </div>
      </section>

      {/* ====================================
          POPULAR CATEGORIES (top 10 trending by job count)
      ==================================== */}

      <section
        id="popular-categories"
        className="mx-auto max-w-7xl scroll-mt-24 px-4 py-7 sm:px-6 sm:py-9"
      >
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
            Explore your next opportunity
          </span>

          <h2 className="mt-2 text-xl font-semibold text-brand-dark sm:text-2xl">
            Popular Work{" "}
            <span className="text-orange-600">
              Categories
            </span>
          </h2>
        </div>

        {categoryLoading ? (
          <div
            role="status"
            className="mt-8 flex justify-center gap-2 text-brand-primary"
          >
            <Loader2 className="animate-spin" size={18} />
            Loading categories...
          </div>
        ) : categoryError ? (
          <div
            role="alert"
            className="mt-8 rounded-xl bg-status-danger-light p-4 text-sm text-status-danger"
          >
            {categoryError}
            <button
              type="button"
              onClick={() =>
                setCategoryRetry((value) => value + 1)
              }
              className="ml-3 font-semibold underline"
            >
              Retry
            </button>
          </div>
        ) : topCategories.length === 0 ? (
          <p className="mt-8 text-center text-content-muted">
            No categories are available yet.
          </p>
        ) : (
          <>
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
            {topCategories.map((category, index) => {
              const count = category.count;
              const isTrending =
                countsReady && count > 0 && index < 3;
              const share = countsReady
                ? Math.round((count / maxCategoryCount) * 100)
                : 0;

              return (
                <button
                  type="button"
                  key={category.id}
                  onClick={() => chooseCategory(category.id)}
                  className="group relative rounded-xl border border-line-default bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:border-orange-600/25 hover:shadow-lg active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
                >
                  {isTrending && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-orange-600">
                      <TrendingUp size={11} />
                      Top {index + 1}
                    </span>
                  )}

                  <div
                    className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg transition group-hover:scale-110 ${
                      index % 2
                        ? "bg-orange-50 text-orange-600"
                        : "bg-brand-light text-brand-primary"
                    }`}
                  >
                    <BriefcaseBusiness size={20} />
                  </div>

                  <h3 className="font-bold leading-6 text-brand-dark">
                    {category.name}
                  </h3>

                  <p className="mt-2 text-xs text-content-muted">
                    {countsReady ? (
                      <>
                        <NumericValue>{count}</NumericValue> published job
                        {count === 1 ? "" : "s"}
                      </>
                    ) : (
                      "Explore category"
                    )}
                  </p>

                  {/* Relative demand bar */}
                  <div
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        isTrending ? "bg-brand-orange" : "bg-brand-primary"
                      }`}
                      style={{ width: `${share}%` }}
                    />
                  </div>

                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-primary">
                    View jobs
                    <ArrowRight
                      size={14}
                      className="transition group-hover:translate-x-1"
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pill button: shown only when more categories exist */}
          {rankedCategories.length > POPULAR_GRID_LIMIT && (
            <div className="mt-8 text-center">
              <Link
                to="/find-jobs"
                className="inline-flex items-center justify-center rounded-full border border-brand-primary bg-white px-8 py-3 text-base font-bold text-brand-primary transition hover:bg-brand-primary hover:text-white active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
              >
                View all other categories
              </Link>
            </div>
          )}
          </>
        )}
      </section>

      {/* RESERVED AD SLOT: category section boundary */}
      <div className="mx-auto max-w-7xl px-4 pb-5 sm:px-6">
        <AdPlacement slot="home-after-categories" />
      </div>

      {/* ====================================
          COMMUNITY AND LIVE COUNTS
      ==================================== */}

      <section className="border-y border-brand-light bg-brand-light">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-7 sm:px-6 sm:py-9 lg:grid-cols-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
              Built around everyday work
            </span>

            <h2 className="mt-2 text-xl font-semibold leading-tight text-brand-dark sm:text-2xl">
              Connecting people.
              <br />
              <span className="text-orange-600">
                Creating opportunities.
              </span>
            </h2>

            <p className="mt-4 max-w-lg text-[13px] leading-6 text-content-muted">
              Explore published jobs, compare the details and
              take your next step. When you need help with work,
              create your own job post from the same account.
            </p>

            <Link
              to="/find-jobs"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-primary px-5 py-3 font-bold text-white transition hover:bg-brand-hover active:scale-[0.98]"
            >
              Explore Jobs
              <ArrowRight size={17} />
            </Link>
          </div>

          <div className="rounded-2xl border border-white bg-white/80 p-6 shadow-sm sm:p-8">
            <div className="grid grid-cols-2 gap-4">
              <StatTile
                label="Published jobs"
                value={loading || error ? null : jobs.length}
              />
              <StatTile
                label="Featured jobs"
                value={
                  loading || error
                    ? null
                    : jobs.filter((job) => job.is_featured).length
                }
              />
              <StatTile
                label="Urgent listings"
                value={
                  loading || error
                    ? null
                    : jobs.filter((job) => job.is_urgent).length
                }
              />
              <StatTile
                label="Job categories"
                value={
                  categoryLoading || categoryError
                    ? null
                    : categories.length
                }
              />
            </div>

            <p className="mt-4 text-xs leading-5 text-content-muted">
              Listing counts reflect the currently loaded API
              data.
            </p>
          </div>
        </div>
      </section>

      {/* RESERVED AD SLOT: between job discovery and informational sections */}
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
        <AdPlacement slot="home-after-latest-jobs" />
      </div>

      {/* ====================================
          HOW IT WORKS
      ==================================== */}

      <section className="bg-surface-page px-4 py-7 sm:px-6 sm:py-9">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
              Simple from start to finish
            </span>

            <h2 className="mt-2 text-xl font-semibold text-brand-dark sm:text-2xl">
              Your Work{" "}
              <span className="text-orange-600">
                Journey
              </span>
            </h2>

            <p className="mt-3 text-sm text-content-muted">
              Choose what you want to do. Your account stays
              the same.
            </p>

            <div className="mt-6 inline-flex rounded-full border border-brand-light bg-white p-1">
              {(
                [
                  ["apply", "Find a Job"],
                  ["post", "Post a Job"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={journey === value}
                  onClick={() => setJourney(value)}
                  className={`rounded-full px-6 py-2.5 text-sm font-bold transition ${
                    journey === value
                      ? (value === "post" ? "bg-orange-600 text-white" : "bg-brand-primary text-white")
                      : "text-content-muted hover:text-brand-primary"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {steps.map(([title, text], index) => (
              <article
                key={`${journey}-${title}`}
                className="relative rounded-xl border border-brand-light bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-xl font-extrabold text-orange-600">
                  0{index + 1}
                </span>

                <h3 className="mt-3 text-base font-semibold text-brand-dark">
                  {title}
                </h3>

                <p className="mt-2 text-[13px] leading-6 text-content-muted">
                  {text}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-7 text-center">
            <Link
              to={
                journey === "apply"
                  ? "/find-jobs"
                  : "/contractor/post-job"
              }
              className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-[13px] font-semibold text-white transition active:scale-[0.98] ${journey === "apply" ? "bg-brand-primary hover:bg-brand-hover" : "bg-orange-600 hover:bg-orange-800"}`}
            >
              {journey === "apply"
                ? "Explore Jobs"
                : "Create a Job Post"}
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* ====================================
          SHARED PROFILE AND CALCULATOR
      ==================================== */}

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-7 sm:px-6 sm:py-9 lg:grid-cols-2">
        <div className="rounded-2xl border border-brand-light bg-linear-to-br from-brand-light to-white p-4 sm:p-6">
          <UserRound size={34} className="text-brand-primary" />

          <h2 className="mt-5 text-xl font-bold text-brand-dark">
            One profile.
            <br />
            <span className="text-orange-600">
              Both opportunities.
            </span>
          </h2>

          <p className="mt-4 text-[13px] leading-6 text-content-muted">
            Update your account information once. Move between
            applying for jobs and managing your own posts
            without creating another account.
          </p>

          <div className="mt-6 space-y-3">
            {[
              "Shared account information",
              "Applications and posting dashboards",
              "Reviews after completed work",
            ].map((text) => (
              <p
                key={text}
                className="flex items-center gap-2 text-sm font-semibold"
              >
                <CheckCircle2
                  size={17}
                  className="text-brand-primary"
                />
                {text}
              </p>
            ))}
          </div>

          <Link
            to="/profile"
            className="mt-7 inline-flex items-center gap-2 font-bold text-brand-primary"
          >
            Open My Profile
            <ArrowRight size={17} />
          </Link>
        </div>

        <div className="rounded-2xl border border-orange-50 bg-orange-50/40 p-4 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-white p-3 text-orange-600">
              <Calculator size={26} />
            </span>

            <h2 className="text-xl font-bold text-brand-dark">
              Plan Your Earnings
            </h2>
          </div>

          <p className="mt-4 text-[13px] leading-6 text-content-muted">
            Enter your own daily rate and planned workdays to
            calculate an estimate.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <label className="text-sm font-semibold">
              Daily rate (₹)
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={dailyRate}
                onChange={(event) =>
                  setDailyRate(event.target.value)
                }
                placeholder="Enter rate"
                className="mt-2 w-full rounded-xl border border-orange-50 bg-white p-3 outline-none focus:ring-2 focus:ring-orange-600/25"
              />
            </label>

            <label className="text-sm font-semibold">
              Days per month
              <input
                type="number"
                min="1"
                max="31"
                step="1"
                value={workingDays}
                onChange={(event) =>
                  setWorkingDays(event.target.value)
                }
                className="mt-2 w-full rounded-xl border border-orange-50 bg-white p-3 outline-none focus:ring-2 focus:ring-orange-600/25"
              />
            </label>
          </div>

          {/* Quick rate presets */}
          <div
            role="group"
            aria-label="Quick daily rate presets"
            className="mt-3 flex flex-wrap gap-2"
          >
            {RATE_PRESETS.map((rate) => (
              <button
                key={rate}
                type="button"
                aria-pressed={Number(dailyRate) === rate}
                onClick={() => setDailyRate(String(rate))}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-95 ${
                  Number(dailyRate) === rate
                    ? "border-orange-600 bg-orange-600 text-white"
                    : "border-orange-600/25 bg-white text-orange-600 hover:bg-orange-50"
                }`}
              >
                ₹{rate.toLocaleString("en-IN")}
              </button>
            ))}
          </div>

          {/* Days slider */}
          <div className="mt-4">
            <input
              type="range"
              min={1}
              max={31}
              step={1}
              value={sliderDays}
              onChange={(event) => setWorkingDays(event.target.value)}
              aria-label="Workdays per month"
              className="w-full accent-orange-600"
            />
            <div className="flex justify-between text-[11px] font-semibold text-content-muted">
              <span>1 day</span>
              <span>31 days</span>
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-orange-50 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-content-muted">
              Your estimated total
            </p>
            <p
              aria-live="polite"
              className="mt-2 text-2xl font-bold text-orange-600"
            >
              {estimate !== null
                ? money(estimate)
                : "Enter a valid rate and days"}
            </p>
          </div>

          <p className="mt-3 text-xs leading-5 text-content-muted">
            A calculation from your inputs—not guaranteed
            earnings or a job offer.
          </p>
        </div>
      </section>

      {/* ====================================
          PLANS & PRICING
      ==================================== */}

      <section className="px-5 py-9 sm:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-2xl border border-brand-light bg-linear-to-br from-white via-white to-brand-light px-6 py-8 shadow-sm sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-10 -top-20 h-56 w-56 rounded-full bg-orange-50/70" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-orange-600">
                <CreditCard size={15} />
                Hiring plans
              </span>
              <h2 className="mt-3 text-xl font-bold text-brand-dark sm:text-2xl">
                Plans &amp; Pricing
              </h2>
              <p className="mt-3 text-[13px] leading-6 text-content-secondary sm:text-base">
                Explore current job-posting plans and their published prices.
                Worker subscription plans are not currently available.
              </p>
            </div>
            <Link
              to="/plans"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-800"
            >
              View plans
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* ====================================
          PLATFORM FLOW
      ==================================== */}

      <section className="border-y border-line-default bg-surface-page px-5 py-12 sm:px-8">
        <div className="mx-auto grid max-w-7xl gap-6 md:grid-cols-3">
          {[
            {
              Icon: UserRound,
              title: "One account",
              text:
                "Use the same profile to apply for work and post jobs.",
            },
            {
              Icon: ShieldCheck,
              title: "Approval before publishing",
              text:
                "New job posts go through admin approval before appearing publicly.",
            },
            {
              Icon: ClipboardCheck,
              title: "Track every step",
              text:
                "Follow applications, review applicants and manage hiring progress.",
            },
          ].map(({ Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <span className="h-fit rounded-xl bg-white p-3 text-brand-primary shadow-sm">
                <Icon size={24} />
              </span>

              <div>
                <h3 className="font-bold text-brand-dark">
                  {title}
                </h3>
                <p className="mt-2 text-[13px] leading-6 text-content-muted">
                  {text}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ====================================
          FAQ (smooth open / close)
      ==================================== */}

      <section className="mx-auto max-w-3xl px-4 py-7 sm:px-6 sm:py-9">
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
            Have a question?
          </span>

          <h2 className="mt-3 text-2xl font-bold text-brand-dark">
            Frequently Asked{" "}
            <span className="text-orange-600">
              Questions
            </span>
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {faqItems.map((item, index) => {
            const isOpen = openFaq === index;

            return (
              <div
                key={item.question}
                className={`overflow-hidden rounded-2xl border transition ${
                  isOpen
                    ? "border-brand-primary/25 bg-brand-light/40"
                    : "border-line-default bg-white hover:border-brand-primary/25"
                }`}
              >
                <h3>
                  <button
                    type="button"
                    id={`faq-button-${index}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${index}`}
                    onClick={() =>
                      setOpenFaq(isOpen ? null : index)
                    }
                    className="flex w-full items-center justify-between gap-4 p-5 text-left text-sm font-bold text-brand-dark"
                  >
                    {item.question}

                    <ChevronDown
                      size={18}
                      className={`shrink-0 transition-transform duration-300 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </h3>

                <div
                  id={`faq-answer-${index}`}
                  role="region"
                  aria-labelledby={`faq-button-${index}`}
                  aria-hidden={!isOpen}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                    isOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="px-5 pb-5 text-[13px] leading-6 text-content-muted">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ====================================
          FINAL CTA
      ==================================== */}

      <section className="px-5 pb-14 sm:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-2xl bg-brand-dark px-6 py-12 text-center text-white sm:px-12">
          <div className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full border-[35px] border-white/5" />

          <h2 className="relative text-2xl font-bold sm:text-4xl">
            Your Next Opportunity{" "}
            <span className="text-brand-orange">
              Starts Here.
            </span>
          </h2>

          <p className="relative mx-auto mt-4 max-w-2xl text-[13px] leading-6 text-brand-light">
            Find work, create opportunities and keep everything
            connected with one account.
          </p>

          <div className="relative mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/find-jobs"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-5 py-3 text-[13px] font-semibold text-white transition hover:bg-brand-hover"
            >
              Find Jobs
              <ArrowRight size={17} />
            </Link>

            <Link
              to="/contractor/post-job"
              className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-5 py-3 text-[13px] font-semibold text-white transition hover:bg-orange-800"
            >
              Post a Job
              <Plus size={17} />
            </Link>
          </div>
        </div>
      </section>

      {/* ====================================
          TOAST + BACK TO TOP
      ==================================== */}

      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 transition-all duration-200 motion-reduce:transition-none ${
          toast ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        {toast && (
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-dark px-4 py-2 text-xs font-semibold text-white shadow-lg">
            <BookmarkCheck size={14} />
            {toast}
          </span>
        )}
      </div>

      <button
        type="button"
        aria-label="Back to top"
        onClick={scrollToTop}
        tabIndex={showTop ? 0 : -1}
        className={`fixed bottom-6 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-brand-primary text-white shadow-lg transition-all duration-200 hover:bg-brand-hover active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary motion-reduce:transition-none ${
          showTop
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-3 opacity-0"
        }`}
      >
        <ArrowUp size={20} />
      </button>
    </div>
  );
}