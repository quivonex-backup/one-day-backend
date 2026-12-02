import {
  useEffect,
  useRef,
  useState,
} from "react";

import { Link } from "react-router";

import axios from "axios";

import {
  AlertCircle,
  ArrowRight,
  BriefcaseBusiness,
  IndianRupee,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import api from "../../services/api";
import Pagination, {
  PAGE_SIZE,
} from "../../components/common/Pagination";
import NumericValue from "../../components/common/NumericValue";

// ==========================================
// TYPES
// ==========================================

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  count?: number;
  page?: number;
  page_size?: number;
  total_pages?: number;
  data: T;
}

interface Job {
  id: number;
  job_title: string;
  job_description: string;
  address: string;
  pincode: string;

  salary_type: string;
  daily_wage: string | number | null;
  hourly_wage?: string | number | null;
  distance_km?: number;
  external_apply?: boolean;
  minimum_salary: string | number | null;
  maximum_salary: string | number | null;

  is_featured: boolean;
  is_urgent: boolean;
}

// ==========================================
// HELPERS
// ==========================================

function formatMoney(
  value: string | number | null | undefined,
): string | null {
  if (value === null || value === "") {
    return null;
  }

  const amount = Number(value);

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function getSalary(job: Job): string {
  if (job.salary_type === "NEGOTIABLE") {
    return "Salary negotiable";
  }

  if (job.salary_type === "HOURLY") {
    const wage = formatMoney(job.hourly_wage);
    return wage ? `${wage} per hour` : "Salary not mentioned";
  }

  if (job.salary_type === "DAILY") {
    const dailyWage = formatMoney(job.daily_wage);

    return dailyWage
      ? `${dailyWage} per day`
      : "Salary not mentioned";
  }

  const minimum = formatMoney(job.minimum_salary);
  const maximum = formatMoney(job.maximum_salary);

  if (!minimum && !maximum) {
    return "Salary not mentioned";
  }

  const period =
    job.salary_type === "MONTHLY"
      ? "per month"
      : job.salary_type === "YEARLY"
        ? "per year"
        : "";

  const salary =
    minimum && maximum && minimum !== maximum
      ? `${minimum} – ${maximum}`
      : minimum || maximum;

  return `${salary}${period ? ` ${period}` : ""}`;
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
        : "Unable to load recommended jobs.")
    );
  }

  return error instanceof Error
    ? error.message
    : "Unable to load recommended jobs.";
}

// ==========================================
// PAGE
// ==========================================

export default function RecommendedJobs() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [emptyMessage, setEmptyMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(1);
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [radius, setRadius] = useState(25);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const locationRequest = useRef(0);
  const nearby = coordinates !== null;

  useEffect(() => () => { locationRequest.current += 1; }, []);

  function requestLocation(): void {
    setLocationError("");
    if (!navigator.geolocation || !window.isSecureContext) {
      setLocationError(coordinates
        ? "Location is unavailable. Nearby results still use your previous location."
        : "Location is unavailable. Use HTTPS or localhost, or continue with recommendations.");
      return;
    }
    const request = ++locationRequest.current;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return;
        if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude) || Math.abs(coords.latitude) > 90 || Math.abs(coords.longitude) > 180) {
          setLocating(false);
          setLocationError(coordinates ? "Invalid location received. Nearby results still use your previous location." : "Invalid location received. Please try again.");
          return;
        }
        setCoordinates({ latitude: coords.latitude, longitude: coords.longitude });
        setPage(1);
        setLocating(false);
      },
      (failure) => {
        if (request !== locationRequest.current) return;
        setLocating(false);
        const message = failure.code === 1
          ? "Location permission denied. Enable location in browser settings or continue with recommendations."
          : failure.code === 3
            ? "Location request timed out. Please try again."
            : "Your location is unavailable. Please try again or use manual search.";
        setLocationError(coordinates ? `${message} Nearby results still use your previous location.` : message);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }

  function showRecommendations(): void {
    locationRequest.current += 1;
    setLocating(false);
    setLocationError("");
    setCoordinates(null);
    setPage(1);
  }

  // ========================================
  // LOAD RECOMMENDED JOBS
  // ========================================

  useEffect(() => {
    const controller = new AbortController();

    const loadRecommendations = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.post<ApiResponse<Job[]>>(
          coordinates ? "/jobs/nearby/" : "/jobs/recommended/",
          coordinates
            ? { ...coordinates, radius_km: radius, page, page_size: PAGE_SIZE }
            : { page, page_size: PAGE_SIZE },
          { signal: controller.signal },
        );

        if (
          !response.data.success ||
          !Array.isArray(response.data.data)
        ) {
          throw new Error(
            response.data.message ||
              "Unable to load recommended jobs.",
          );
        }

        if (controller.signal.aborted) return;
        setJobs(response.data.data);
        setTotalCount(response.data.count ?? response.data.data.length);
        setEmptyMessage(response.data.message || "");
      } catch (err: unknown) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(err));
          setJobs([]);
          setTotalCount(0);
          setEmptyMessage("");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadRecommendations();

    return () => controller.abort();
  }, [page, retry, coordinates, radius]);

  // ========================================
  // UI
  // ========================================

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-3 sm:space-y-4">
      <section className="overflow-hidden rounded-xl bg-linear-to-br from-brand-dark to-brand-primary px-4 py-3 text-white shadow-ui-card sm:px-5 sm:py-3">
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="shrink-0 rounded-lg bg-white/15 p-2">
        <Sparkles size={18} />
      </span>

      <div>
        <p className="text-xs font-semibold text-brand-light">
          Find Jobs Activity
        </p>

        <h1 className="text-page-title font-semibold">
          Recommended Jobs
        </h1>

        <p className="mt-0.5 max-w-2xl text-xs leading-5 text-brand-light sm:text-[13px]">
          Recommendations match published jobs against the skills on
          your profile.
        </p>
      </div>
    </div>

    <Link
      to="/worker/skills"
      className="rounded-lg border border-white/40 bg-white/10 px-3.5 py-2 text-[13px] font-semibold text-white transition hover:bg-white/20"
    >
      Update Skills
    </Link>
  </div>
</section>

      <section className="rounded-ui-card border border-line-default bg-white p-3 shadow-ui-card sm:p-4">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button type="button" aria-pressed={!nearby} onClick={showRecommendations}
            className={`min-h-10 rounded-lg px-2.5 py-2 text-xs font-semibold ${!nearby ? "bg-brand-primary text-white" : "border border-brand-primary/20 text-brand-hover"}`}>
            Skill recommendations
          </button>
          <button type="button" aria-pressed={nearby} disabled={locating} onClick={requestLocation}
            className={`inline-flex items-center justify-center gap-1.5 min-h-10 rounded-lg px-2.5 py-2 text-xs font-semibold disabled:opacity-60 ${nearby ? "bg-brand-primary text-white" : "border border-brand-primary/20 text-brand-hover"}`}>
            {locating ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />}
            {locating ? "Getting location..." : nearby ? "Update my location" : "Use my location"}
          </button>
          <label className="flex min-w-0 items-center gap-2 text-xs text-content-secondary">
            Radius
            <select value={radius} onChange={(event) => { setRadius(Number(event.target.value)); setPage(1); }}
              className="min-h-10 rounded-lg border border-line-default bg-white px-2 py-1.5 text-xs">
              {[5, 10, 25, 50, 100].map((km) => <option key={km} value={km}>{km} km</option>)}
            </select>
          </label>
          <Link to="/find-jobs" className="flex min-h-10 items-center justify-center text-center text-xs font-semibold text-brand-hover underline">Search & filters</Link>
        </div>
        {locationError && <p role="alert" className="mt-3 rounded-lg bg-status-warning-light p-2.5 text-[13px] text-status-warning">{locationError}</p>}
        {nearby && <p className="mt-3 text-xs text-content-muted">Published jobs within {radius} km, nearest first. These results are based on distance, not skill matching.</p>}
      </section>
      <section className="rounded-xl border border-line-default bg-white p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold text-content-muted">
              {nearby ? "Location-based opportunities" : "Skill-matched opportunities"}
            </p>

            <h2 className="mt-1 text-section-title font-semibold text-brand-dark">
              {nearby ? "Jobs near you" : "Jobs for your profile"}
            </h2>

            <p className="mt-1 text-xs text-content-muted">
              {loading ? "Finding jobs…" : error ? "Unable to load jobs" : (<>
                <NumericValue>{totalCount}</NumericValue>{" "}
                {nearby ? "nearby" : "matching"} job{totalCount === 1 ? "" : "s"} found.
              </>)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-brand-primary/20 px-4 py-2.5 text-[13px] font-semibold text-brand-hover hover:bg-brand-light disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </section>

      {error && (
        <section
          role="alert"
          className="rounded-xl border border-status-danger/20 bg-status-danger-light p-3 text-status-danger"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              size={18}
              className="mt-0.5 shrink-0"
            />

            <div>
              <p className="font-semibold">
                {nearby ? "Nearby jobs could not be loaded" : "Recommended jobs could not be loaded"}
              </p>

              <p className="mt-1 text-[13px]">{error}</p>

              <button
                type="button"
                onClick={() =>
                  setRetry((value) => value + 1)
                }
                className="mt-3 inline-flex items-center gap-2 text-[13px] font-semibold underline"
              >
                Try again
                <RefreshCw size={16} />
              </button>
            </div>
          </div>
        </section>
      )}

      {loading ? (
        <section className="flex min-h-40 items-center justify-center rounded-xl border border-line-default bg-white">
          <div className="flex items-center gap-3 text-[13px] font-semibold text-content-secondary">
            <Loader2 size={18} className="animate-spin" />
            {nearby ? "Loading nearby jobs..." : "Loading recommended jobs..."}
          </div>
        </section>
      ) : !error ? (
        totalCount === 0 ? (
          <section className="rounded-xl border border-line-default bg-white p-5 text-center shadow-ui-card">
            <BriefcaseBusiness
              size={32}
              className="mx-auto text-content-muted"
            />

            <h2 className="mt-2.5 break-words text-card-title font-semibold text-brand-dark">
              {nearby ? "No nearby jobs found" : emptyMessage.toLowerCase().includes("skills")
                ? "Add skills to get recommendations"
                : "No matching jobs available right now"}
            </h2>

            <p className="mx-auto mt-2 max-w-md text-[13px] leading-5 text-content-muted">
              {nearby ? "Try a larger search radius or explore all published jobs." : emptyMessage ||
                "New matching jobs are added regularly. You can explore all published jobs while you wait."}
            </p>

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {!nearby && emptyMessage.toLowerCase().includes("skills") && (
                <Link
                  to="/worker/skills"
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-3 py-2.5 text-[13px] font-semibold text-white hover:bg-brand-hover"
                >
                  Add Skills
                  <ArrowRight size={15} />
                </Link>
              )}
              <Link
                to="/find-jobs"
                className="inline-flex items-center gap-2 rounded-xl border border-brand-primary/20 px-3 py-2.5 text-[13px] font-semibold text-brand-hover hover:bg-brand-light"
              >
                Explore All Jobs
                <ArrowRight size={15} />
              </Link>
            </div>
          </section>
        ) : (
          <>
            <section className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {jobs.map((job) => (
                <article
                  key={job.id}
                  className="flex min-w-0 flex-col rounded-xl border border-line-default bg-white p-3 shadow-ui-card transition hover:border-brand-primary/20 hover:shadow-ui-hover"
                >
                  <div className="flex flex-wrap gap-2">
                    {job.is_featured && (
                      <span className="rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-semibold text-brand-hover">
                        Featured
                      </span>
                    )}

                    {job.is_urgent && (
                      <span className="rounded-full bg-employer-light px-2 py-0.5 text-[11px] font-semibold text-employer-primary">
                        Urgent Hiring
                      </span>
                    )}

                    <span className="rounded-full bg-status-success-light px-2 py-0.5 text-[11px] font-semibold text-status-success">
                      {nearby ? "Nearby" : "Skill match"}
                    </span>
                    {job.external_apply && <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-content-secondary">Company website</span>}
                  </div>

                  <h2 className="mt-2.5 break-words text-card-title font-semibold text-brand-dark">
                    {job.job_title}
                  </h2>

                  <p className="mt-1.5 line-clamp-3 text-[13px] leading-5 text-content-secondary">
                    {job.job_description}
                  </p>

                  <div className="mt-2.5 space-y-1.5 border-t border-line-default pt-2.5 pb-2.5">
                    <p className="flex items-start gap-2 text-[13px] text-content-secondary">
                      <MapPin
                        size={15}
                        className="mt-0.5 shrink-0 text-employer-primary"
                      />

                      <span className="min-w-0 break-words">
                        {job.address || "Location not provided"}
                        {job.pincode
                          ? ` - ${job.pincode}`
                          : ""}
                      </span>
                    </p>

                    {nearby && typeof job.distance_km === "number" && Number.isFinite(job.distance_km) && (
                      <p className="text-[13px] font-semibold text-brand-hover">{job.distance_km.toLocaleString("en-IN", { maximumFractionDigits: 2 })} km away</p>
                    )}
                    <p className="flex items-center gap-2 text-[13px] font-semibold text-brand-hover">
                      <IndianRupee
                        size={15}
                        className="shrink-0"
                      />
                      {getSalary(job)}
                    </p>
                  </div>

                  <Link
                    to={`/job/${job.id}`}
                    className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-3 py-2.5 text-[13px] font-semibold text-white transition hover:bg-brand-hover"
                  >
                    View Job Details
                    <ArrowRight size={15} />
                  </Link>
                </article>
              ))}
            </section>
            <Pagination
              page={page}
              totalItems={totalCount}
              onPageChange={setPage}
            />
          </>
        )
      ) : null}

      <section className="rounded-xl border border-brand-light bg-brand-light p-3">
        <div className="flex items-start gap-3">
          <Sparkles
            size={18}
            className="mt-0.5 shrink-0 text-brand-primary"
          />

          <p className="text-[13px] leading-5 text-brand-dark">
            {nearby ? "Nearby results include published jobs with stored GPS coordinates. Use manual search to find other listings." : "Recommendations use the skills saved to your profile and show active published jobs that match them."}
          </p>
        </div>
      </section>
    </div>
  );
}