import {
  useEffect,
  useMemo,
  useState,
  useRef,
  type FormEvent,
} from "react";

import { Link } from "react-router";
import axios from "axios";

import {
  AlertCircle,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Pencil,
  ExternalLink,
  RefreshCw,
  Trash2,
  UserCheck,
  UsersRound,
  XCircle,
} from "lucide-react";

import api from "../../services/api";
import Pagination, {
  usePagination,
} from "../../components/common/Pagination";
import NumericValue from "../../components/common/NumericValue";

// ==========================================
// TYPES
// ==========================================

type JobStatus =
  | "DRAFT"
  | "PAYMENT_PENDING"
  | "PENDING_APPROVAL"
  | "PUBLISHED"
  | "REJECTED"
  | "CLOSED"
  | "COMPLETED"
  | "CANCELLED";

interface Job {
  id: number;
  job_title: string;
  job_description: string;
  address: string;
  pincode: string;

  salary_type: string;
  daily_wage: string | number | null;
  hourly_wage?: string | number | null;
  other_benefits?: string;
  external_apply?: boolean;
  external_apply_url?: string;
  district_name?: string;
  state_name?: string;
  postal_location?: PostalOption | null;
  job_latitude?: string | number | null;
  job_longitude?: string | number | null;
  minimum_salary: string | number | null;
  maximum_salary: string | number | null;

  number_of_vacancies: number;
  job_start_date: string;
  job_end_date: string;
  application_deadline: string;

  status: JobStatus;
  is_featured: boolean;
  is_urgent: boolean;
  created_at: string;

  // Number of people who applied (sent by the backend).
  applied_count?: number | string | null;
}

interface PostalOption {
  id: number;
  post_office: string;
  district_name: string;
  state_name: string;
}

interface JobsResponse {
  success: boolean;
  message?: string;
  count: number;
  data: Job[];
}

interface ActionResponse {
  success: boolean;
  message?: string;
}

type JobFilter = "ALL" | JobStatus;

type RunAction = (
  job: Job,
  path: string,
  confirmationText: string,
  nextStatus?: JobStatus,
  deleteJob?: boolean,
) => Promise<void>;

// ==========================================
// HELPERS
// ==========================================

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
        : "Something went wrong.")
    );
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong.";
}

function getStatusLabel(status: JobStatus): string {
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStatusStyle(status: JobStatus): string {
  const styles: Record<JobStatus, string> = {
    DRAFT: "border-line-default bg-surface-muted text-content-secondary",
    PAYMENT_PENDING: "border-status-warning-light bg-status-warning-light text-status-warning",
    PENDING_APPROVAL: "border-orange-50 bg-orange-50 text-orange-600",
    PUBLISHED: "border-status-success-light bg-status-success-light text-status-success",
    REJECTED: "border-status-danger-light bg-status-danger-light text-status-danger",
    CLOSED: "border-orange-50 bg-orange-50 text-orange-600",
    COMPLETED: "border-status-success-light bg-status-success-light text-status-success",
    CANCELLED: "border-line-default bg-surface-muted text-content-secondary",
  };

  return styles[status];
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMoney(
  value: string | number | null,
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
    return "Negotiable";
  }

  if (job.salary_type === "HOURLY") {
    const wage = formatMoney(job.hourly_wage ?? null);
    return wage ? `${wage} / hour` : "Not mentioned";
  }

  if (job.salary_type === "DAILY") {
    const dailyWage = formatMoney(job.daily_wage);

    return dailyWage
      ? `${dailyWage} / day`
      : "Not mentioned";
  }

  const minimum = formatMoney(job.minimum_salary);
  const maximum = formatMoney(job.maximum_salary);

  if (!minimum && !maximum) {
    return "Not mentioned";
  }

  const amount =
    minimum && maximum && minimum !== maximum
      ? `${minimum} – ${maximum}`
      : minimum || maximum;

  const period =
    job.salary_type === "MONTHLY"
      ? "/ month"
      : job.salary_type === "YEARLY"
        ? "/ year"
        : "";

  return `${amount} ${period}`;
}

// Format existing and new job addresses without repeating location fields.
function formatJobAddress(job: Job): string {
  const clean = (value?: string | null): string =>
    (value ?? "").trim().replace(/\s+/g, " ");
  const key = (value: string): string => clean(value).toLocaleLowerCase("en-IN");
  const displayName = (value: string): string =>
    value === value.toUpperCase()
      ? value.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
      : value;

  const district = clean(job.district_name) || clean(job.postal_location?.district_name);
  const state = clean(job.state_name) || clean(job.postal_location?.state_name);
  const pincode = clean(job.pincode);
  const parts: string[] = [];
  const seen = new Set<string>();
  const add = (value: string): void => {
    const normalized = key(value);
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    parts.push(value);
  };

  let address = (job.address ?? "").trim() || clean(job.postal_location?.post_office);
  // Remove a trailing copy of the exact pincode, not unrelated street numbers.
  if (pincode && /^\d{6}$/.test(pincode)) {
    address = address.replace(new RegExp(`(?:^|[\\s,·-]+)${pincode}$`), "").trim();
  }

  for (const raw of address.split(/[,·\n]+/)) {
    const part = clean(raw);
    if (!part || key(part) === key(pincode)) continue;
    // Only remove complete location components; preserve street and building names.
    if (key(part) === key(district) || key(part) === key(state)) continue;
    add(part);
  }

  add(displayName(district));
  add(displayName(state));
  const location = parts.join(", ");
  return location && pincode
    ? `${location} - ${pincode}`
    : location || pincode || "Not specified";
}

function getVacancyLabel(count: number): string {
  return `${count} ${count === 1 ? "vacancy" : "vacancies"}`;
}

// Returns null only when backend did not send applied_count.
function getApplicantCount(job: Job): number | null {
  const raw = job.applied_count;

  if (raw === null || raw === undefined || raw === "") {
    return null;
  }

  const count = Number(raw);

  return Number.isFinite(count) && count >= 0
    ? Math.floor(count)
    : null;
}

// Table header: small column titles, same left alignment as the cells.
const TH_CLASS =
  "px-3 py-2.5 text-left text-[10px] font-semibold uppercase tracking-wide text-content-muted";

// Every table cell: same padding and vertically centered.
const TD_CLASS = "px-3 py-3 align-middle";

// Lets long words / emails / pincodes wrap instead of pushing the layout wider.
const WRAP = "[overflow-wrap:anywhere]";

// ==========================================
// SMALL PIECES
// ==========================================

function ApplicantCount({
  job,
  compact = false,
}: {
  job: Job;
  compact?: boolean;
}) {
  const count = getApplicantCount(job);
  if (job.external_apply) {
    return <span className="text-xs text-content-muted">External applications</span>;
  }

  if (count === null) {
    return <span className="text-xs text-content-muted">—</span>;
  }

  return (
    <Link
      to={`/contractor/applicants?job_id=${job.id}`}
      title="View applicants"
      className={`inline-flex items-center gap-1.5 whitespace-normal rounded-full px-2 py-0.5 font-semibold transition ${
        compact ? "text-[11px]" : "text-xs"
      } ${
        count > 0
          ? "bg-orange-50 text-orange-600 hover:bg-orange-50"
          : "bg-surface-muted text-content-muted hover:bg-surface-muted"
      }`}
    >
      <UserCheck size={compact ? 13 : 14} className="shrink-0" />
      <NumericValue>{count}</NumericValue>{" "}
      {count === 1 ? "applicant" : "applicants"}
    </Link>
  );
}

function JobActions({
  job,
  actionJobId,
  onAction,
  onEdit,
  compact = false,
}: {
  job: Job;
  actionJobId: number | null;
  onAction: RunAction;
  onEdit: (job: Job) => void;
  compact?: boolean;
}) {
  return (
    <details className="relative inline-block text-left">
      <summary
        className={`cursor-pointer list-none rounded-md border border-line-default bg-white font-semibold text-content-secondary transition hover:bg-surface-page ${
          compact
            ? "px-2.5 py-1 text-[11px]"
            : "px-3 py-1.5 text-xs"
        }`}
      >
        Actions
      </summary>

      <div className="absolute right-0 z-20 mt-1.5 w-44 overflow-hidden rounded-lg border border-line-default bg-white py-1 shadow-xl">
        {EDITABLE_STATUSES.includes(job.status) && (
          <button type="button" disabled={actionJobId !== null} onClick={(event) => {
            event.currentTarget.closest("details")?.removeAttribute("open");
            onEdit(job);
          }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-orange-600 hover:bg-orange-50 disabled:opacity-60">
            <Pencil size={14} /> Edit Job
          </button>
        )}
        {/* Option 1: View Applicants */}
        <Link
          to={`/contractor/applicants?job_id=${job.id}`}
          className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-content-secondary transition hover:bg-orange-50 hover:text-orange-600"
        >
          <UsersRound size={14} />
          View Applicants
        </Link>

        {/* Option 2: Close OR Cancel based on status */}
        {job.status === "PUBLISHED" && (
          <button
            type="button"
            disabled={actionJobId === job.id}
            onClick={() =>
              void onAction(
                job,
                "/jobs/close/",
                `Close "${job.job_title}"? New workers will not be able to apply.`,
                "CLOSED",
              )
            }
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-orange-600 transition hover:bg-orange-50 disabled:opacity-60"
          >
            {actionJobId === job.id ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Clock3 size={14} />
            )}
            Close Job
          </button>
        )}

        {["DRAFT", "PENDING_APPROVAL", "REJECTED"].includes(
          job.status,
        ) && (
          <button
            type="button"
            disabled={actionJobId === job.id}
            onClick={() =>
              void onAction(
                job,
                "/jobs/cancel/",
                `Cancel "${job.job_title}"?`,
                "CANCELLED",
              )
            }
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-status-danger transition hover:bg-status-danger-light disabled:opacity-60"
          >
            <XCircle size={14} />
            Cancel Job
          </button>
        )}

        {/* Option 3: Delete */}
        <button
          type="button"
          disabled={actionJobId === job.id}
          onClick={() =>
            void onAction(
              job,
              "/jobs/delete/",
              `Delete "${job.job_title}"? This job will be removed from your active posts.`,
              undefined,
              true,
            )
          }
          className="flex w-full items-center gap-2 border-t border-line-default px-3 py-2 text-left text-xs font-semibold text-status-danger transition hover:bg-status-danger-light disabled:opacity-60"
        >
          <Trash2 size={14} />
          Delete Job
        </button>
      </div>
    </details>
  );
}

// ==========================================
// PAGE
// ==========================================

const EDITABLE_STATUSES: JobStatus[] = ["DRAFT", "PAYMENT_PENDING", "PENDING_APPROVAL", "PUBLISHED", "REJECTED"];

function safeCareersUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}

function ApplicationDetails({ job }: { job: Job }) {
  const url = job.external_apply_url?.trim() ?? "";
  return <div className="mt-1 space-y-1 text-xs text-content-secondary">
    <p className="font-semibold">{job.external_apply ? "External company website" : "Internal applications"}</p>
    {job.external_apply && safeCareersUrl(url) && <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-orange-600 underline"><ExternalLink size={12} /> Company careers page</a>}
    {job.other_benefits && <p className="break-words">Benefits: {job.other_benefits}</p>}
    {job.postal_location === null && <p className="text-content-muted">Manual location</p>}
  </div>;
}

const EDIT_INPUT = "ui-input mt-1 text-base sm:text-body focus:border-orange-600 focus:ring-orange-50";

function EditJobDialog({ job, onClose, onSaved }: { job: Job; onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ job_title: job.job_title, job_description: job.job_description,
    salary_type: job.salary_type, hourly_wage: String(job.hourly_wage ?? ""), daily_wage: String(job.daily_wage ?? ""),
    minimum_salary: String(job.minimum_salary ?? ""), maximum_salary: String(job.maximum_salary ?? ""),
    other_benefits: job.other_benefits ?? "", external_apply: Boolean(job.external_apply), external_apply_url: job.external_apply_url ?? "",
    address: job.address, number_of_vacancies: String(job.number_of_vacancies), pincode: job.pincode,
    district: job.district_name ?? "", state: job.state_name ?? "",
    job_latitude: String(job.job_latitude ?? ""), job_longitude: String(job.job_longitude ?? "") });
  const [options, setOptions] = useState<PostalOption[]>(job.postal_location ? [job.postal_location] : []);
  const [selected, setSelected] = useState(String(job.postal_location?.id ?? ""));
  const [manualAllowed, setManualAllowed] = useState(false);
  const [verified, setVerified] = useState(Boolean(job.postal_location));
  const [looking, setLooking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);
  const gpsRequest = useRef(0);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsChanged, setGpsChanged] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); return () => { request.current += 1; gpsRequest.current += 1; }; }, []);
  function change<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    const locationChanged = ["address", "pincode", "district", "state"].includes(key);
    const coordinateChanged = key === "job_latitude" || key === "job_longitude";
    if (locationChanged || coordinateChanged) {
      gpsRequest.current++; setGpsLoading(false); setGpsChanged(true);
    }
    setForm(previous => ({ ...previous, ...(locationChanged ? {job_latitude: "", job_longitude: ""} : {}), [key]: value }));
  }
  function clearGps() {
    gpsRequest.current++; setGpsLoading(false); setGpsChanged(true);
    setForm(previous => ({...previous, job_latitude: "", job_longitude: ""}));
  }
  async function lookup() {
    const id = ++request.current;
    clearGps();
    setOptions([]); setSelected(""); setManualAllowed(false); setVerified(false); setError("");
    if (!/^\d{6}$/.test(form.pincode)) { setError("Enter a valid six-digit pincode."); return; }
    setLooking(true);
    try {
      const response = await api.post<{success: boolean; data: PostalOption[]; message?: string}>("/common/location/lookup-by-pincode/", {pincode: form.pincode});
      if (id !== request.current) return;
      if (!response.data.success || !Array.isArray(response.data.data) || !response.data.data.length) throw new Error(response.data.message || "No postal records returned.");
      setOptions(response.data.data); setVerified(true);
      if (response.data.data.length === 1) setSelected(String(response.data.data[0].id));
    } catch (err) {
      if (id !== request.current) return;
      if (axios.isAxiosError(err) && err.response?.status === 404 && err.response.data?.manual_entry_allowed === true && Array.isArray(err.response.data?.data) && err.response.data.data.length === 0) {
        if (job.postal_location) { setError("The backend does not permit replacing an official postal location with a manual location. Select an official pincode."); return; }
        setManualAllowed(true); setVerified(true);
      } else setError(getErrorMessage(err));
    } finally { if (id === request.current) setLooking(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (saving || looking || gpsLoading) return; setError("");
    const lat = form.job_latitude.trim(), lng = form.job_longitude.trim();
    if (Boolean(lat) !== Boolean(lng) || (lat && (!Number.isFinite(Number(lat)) || Math.abs(Number(lat)) > 90 || !Number.isFinite(Number(lng)) || Math.abs(Number(lng)) > 180))) {
      setError("Enter both valid GPS coordinates or clear both fields."); return;
    }
    if (!verified || (!manualAllowed && !selected)) { setError("Verify the pincode and choose a postal location first."); return; }
    if (manualAllowed && (form.district.trim().length < 2 || form.state.trim().length < 2)) { setError("Enter district and state names of at least two characters."); return; }
    if (form.external_apply && !safeCareersUrl(form.external_apply_url.trim())) { setError("Enter a valid HTTPS careers URL without credentials."); return; }
    const amountValid = (value: string) => Number.isFinite(Number(value)) && Number(value) > 0;
    if (form.salary_type === "HOURLY" ? !amountValid(form.hourly_wage) : form.salary_type === "DAILY" ? !amountValid(form.daily_wage) : !amountValid(form.minimum_salary) || !amountValid(form.maximum_salary) || Number(form.minimum_salary) > Number(form.maximum_salary)) { setError("Enter valid salary amounts."); return; }
    const payload = { id: job.id, job_title: form.job_title.trim(), job_description: form.job_description.trim(), salary_type: form.salary_type,
      hourly_wage: form.salary_type === "HOURLY" ? form.hourly_wage : "0", daily_wage: form.salary_type === "DAILY" ? form.daily_wage : "0",
      minimum_salary: ["HOURLY", "DAILY"].includes(form.salary_type) ? "0" : form.minimum_salary,
      maximum_salary: ["HOURLY", "DAILY"].includes(form.salary_type) ? "0" : form.maximum_salary,
      other_benefits: form.other_benefits.trim(), external_apply: form.external_apply, external_apply_url: form.external_apply ? form.external_apply_url.trim() : "",
      address: form.address.trim(), number_of_vacancies: Number(form.number_of_vacancies),
      ...(gpsChanged ? {job_latitude: lat ? Number(lat).toFixed(7) : null, job_longitude: lng ? Number(lng).toFixed(7) : null} : {}),
      ...(manualAllowed ? {manual_location: true, manual_pincode: form.pincode, manual_district: form.district.trim(), manual_state: form.state.trim()} : {postal_location_id: Number(selected)}) };
    setSaving(true);
    try { const result = await api.post<ActionResponse>("/jobs/update/", payload); if (!result.data.success) throw new Error(result.data.message || "Unable to update job."); await onSaved(); }
    catch (err) { setError(getErrorMessage(err)); } finally { setSaving(false); }
  }
  const textField = (label: string, key: "job_title" | "address" | "district" | "state", maxLength: number) => <label className="block text-xs font-semibold text-content-secondary">{label}<input required maxLength={maxLength} className={EDIT_INPUT} value={form[key]} onChange={e => change(key,e.target.value)} /></label>;
  const amountField = (label: string, key: "hourly_wage" | "daily_wage" | "minimum_salary" | "maximum_salary") => <label className="block text-xs font-semibold text-content-secondary">{label}<input type="number" required min="0.01" max="99999999.99" step="0.01" className={EDIT_INPUT} value={form[key]} onChange={e => change(key,e.target.value)} /></label>;
  return <dialog ref={dialog} onCancel={e => {e.preventDefault(); if (!saving) onClose();}} className="m-auto max-h-[90dvh] w-[94%] max-w-xl overflow-y-auto rounded-ui-card bg-white p-3 sm:p-5 shadow-xl backdrop:bg-black/50">
    <h2 className="text-lg font-semibold text-brand-dark">Edit Job</h2><p className="mb-4 text-xs text-content-secondary">Changes will be sent for admin approval. Existing promotion credits are not changed by this form.</p>
    <form onSubmit={submit} className="space-y-3">
      {error && <p role="alert" className="rounded-lg bg-status-danger-light p-2 text-sm text-status-danger">{error}</p>}
      <fieldset disabled={saving} className="space-y-3">
      {textField("Job title", "job_title", 100)}
      <label className="block text-xs font-semibold">Description<textarea required className={EDIT_INPUT} rows={4} value={form.job_description} onChange={e=>change("job_description",e.target.value)} /></label>
      <label className="block text-xs font-semibold">Salary type<select className={EDIT_INPUT} value={form.salary_type} onChange={e=>change("salary_type",e.target.value)}>{["HOURLY","DAILY","MONTHLY","YEARLY","NEGOTIABLE"].map(type=><option key={type} value={type}>{type}</option>)}</select></label>
      {form.salary_type === "HOURLY" ? amountField("Hourly wage", "hourly_wage") : form.salary_type === "DAILY" ? amountField("Daily wage", "daily_wage") : <div className="grid grid-cols-2 gap-2">{amountField("Minimum salary", "minimum_salary")}{amountField("Maximum salary", "maximum_salary")}</div>}
      <label className="block text-xs font-semibold">Vacancies<input required type="number" min="1" step="1" className={EDIT_INPUT} value={form.number_of_vacancies} onChange={e=>change("number_of_vacancies",e.target.value)} /></label>
      <label className="block text-xs font-semibold">Other benefits<textarea maxLength={1000} className={EDIT_INPUT} value={form.other_benefits} onChange={e=>change("other_benefits",e.target.value)} /></label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.external_apply} onChange={e=>change("external_apply",e.target.checked)} /> External company website</label>
      {form.external_apply && <label className="block text-xs font-semibold">Company careers URL<input required type="url" maxLength={500} className={EDIT_INPUT} value={form.external_apply_url} onChange={e=>change("external_apply_url",e.target.value)} /></label>}
      <label className="block text-xs font-semibold">Pincode<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} className={EDIT_INPUT} value={form.pincode} onChange={e=>{request.current++;setLooking(false);change("pincode",e.target.value);change("district", "");change("state", "");setVerified(false);setManualAllowed(false);setOptions([]);setSelected("");}} /></label>
      <button type="button" disabled={looking} onClick={()=>void lookup()} className="rounded-lg border border-line-default px-3 py-2 text-xs font-semibold text-orange-600 hover:bg-orange-50">{looking ? "Looking up…" : "Verify pincode"}</button>
      {options.length > 0 && <label className="block text-xs font-semibold">Post office<select required className={EDIT_INPUT} value={selected} onChange={e=>{if (selected !== e.target.value) clearGps(); setSelected(e.target.value);}}><option value="">Select post office</option>{options.map(option=><option key={option.id} value={option.id}>{option.post_office} — {option.district_name}, {option.state_name}</option>)}</select></label>}
      {manualAllowed && <div className="grid grid-cols-2 gap-2">{textField("District", "district", 150)}{textField("State", "state", 150)}</div>}
      {textField("Address", "address", 500)}

      </fieldset>
      <div className="flex justify-end gap-2"><button type="button" disabled={saving} onClick={onClose} className="rounded-lg border border-line-default px-4 py-2 text-body text-content-secondary hover:bg-surface-muted">Cancel</button><button type="submit" disabled={saving || looking || gpsLoading} className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button></div>
    </form>
  </dialog>;
}

export default function ManageJobs() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [actionJobId, setActionJobId] = useState<number | null>(null);
  const [filter, setFilter] = useState<JobFilter>("ALL");

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ========================================
  // LOAD MY JOB POSTS
  // ========================================

  const loadJobs = async (
    isRefresh = false,
  ): Promise<void> => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const response = await api.post<JobsResponse>(
        "/jobs/my-jobs/",
        {},
      );

      if (
        !response.data.success ||
        !Array.isArray(response.data.data)
      ) {
        throw new Error(
          response.data.message ||
            "Unable to load job posts.",
        );
      }

      setJobs(response.data.data);
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadJobs();
  }, []);

  // ========================================
  // JOB ACTIONS
  // ========================================

  const runAction: RunAction = async (
    job,
    path,
    confirmationText,
    nextStatus,
    deleteJob = false,
  ) => {
    const confirmed = window.confirm(confirmationText);

    if (!confirmed) {
      return;
    }

    setActionJobId(job.id);
    setError("");
    setSuccessMessage("");

    try {
      const response = await api.post<ActionResponse>(
        path,
        { id: job.id },
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            "Unable to update this job.",
        );
      }

      if (deleteJob) {
        setJobs((previous) =>
          previous.filter((item) => item.id !== job.id),
        );
      } else if (nextStatus) {
        setJobs((previous) =>
          previous.map((item) =>
            item.id === job.id
              ? { ...item, status: nextStatus }
              : item,
          ),
        );
      }

      setSuccessMessage(
        response.data.message ||
          "Job updated successfully.",
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setActionJobId(null);
    }
  };

  // ========================================
  // FILTERS / COUNTS
  // ========================================

  const filteredJobs = useMemo(() => {
    if (filter === "ALL") {
      return jobs;
    }

    return jobs.filter((job) => job.status === filter);
  }, [jobs, filter]);

  const {
    page,
    setPage,
    resetPage,
    paginatedItems: paginatedJobs,
  } = usePagination(filteredJobs);

  const counts = useMemo(
    () => ({
      total: jobs.length,
      published: jobs.filter(
        (job) => job.status === "PUBLISHED",
      ).length,
      pending: jobs.filter(
        (job) => job.status === "PENDING_APPROVAL",
      ).length,
      closed: jobs.filter(
        (job) => job.status === "CLOSED",
      ).length,
    }),
    [jobs],
  );

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-3">
      {editingJob && <EditJobDialog key={editingJob.id} job={editingJob} onClose={() => setEditingJob(null)} onSaved={async () => {
        setEditingJob(null);
        setSuccessMessage("Job updated and sent for admin approval.");
        await loadJobs(true);
      }} />}
      {/* HEADER */}
      <section className="ui-employer-header !bg-orange-600 !bg-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="rounded-xl bg-white/15 p-2">
              <BriefcaseBusiness size={20} />
            </span>

            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-white/90">
                Employer activity
              </p>

              <h1 className="text-page-title font-semibold">
                My Job Posts
              </h1>

              <p className="mt-0.5 text-xs text-white/90 sm:text-sm">
                Manage your job posts and review applicants.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadJobs(true)}
              disabled={loading || refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw
                size={15}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <Link
              to="/contractor/post-job"
              className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-orange-600 hover:bg-orange-50 sm:text-sm"
            >
              Post a Job
            </Link>
          </div>
        </div>
      </section>

      {/* ERROR */}
      {error && (
        <section
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-status-danger-light bg-status-danger-light p-3.5 text-xs text-status-danger sm:text-sm"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />

          <div className="min-w-0">
            <p className="font-semibold">
              Job posts could not be loaded
            </p>

            <p className={`mt-1 ${WRAP}`}>{error}</p>

            <button
              type="button"
              onClick={() => void loadJobs()}
              className="mt-2 font-semibold underline"
            >
              Try Again
            </button>
          </div>
        </section>
      )}

      {/* SUCCESS */}
      {successMessage && (
        <section className="flex items-start gap-3 rounded-xl border border-status-success-light bg-status-success-light p-3.5 text-xs text-status-success sm:text-sm">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span className={`min-w-0 ${WRAP}`}>{successMessage}</span>
        </section>
      )}

      {/* STATISTICS: 2 x 2 on mobile, 4 in a row on large screens */}
      <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="min-h-[76px] min-w-0 rounded-xl border border-line-default bg-white px-3 py-2.5 shadow-ui-card">
          <p className="text-[11px] font-semibold text-content-muted">
            Total Job Posts
          </p>

          <p className="mt-0.5 text-stat font-semibold leading-none text-brand-dark">
            <NumericValue>{counts.total}</NumericValue>
          </p>
        </div>

        <div className="min-h-[76px] min-w-0 rounded-xl border border-status-success-light bg-status-success-light px-3 py-2.5">
          <p className="text-[11px] font-semibold text-status-success">
            Published
          </p>

          <p className="mt-0.5 text-stat font-semibold leading-none text-status-success">
            <NumericValue>{counts.published}</NumericValue>
          </p>
        </div>

        <div className="min-h-[76px] min-w-0 rounded-xl border border-orange-50 bg-orange-50 px-3 py-2.5">
          <p className="text-[11px] font-semibold text-orange-600">
            Pending Approval
          </p>

          <p className="mt-0.5 text-stat font-semibold leading-none text-orange-600">
            <NumericValue>{counts.pending}</NumericValue>
          </p>
        </div>

        <div className="min-h-[76px] min-w-0 rounded-xl border border-orange-50 bg-orange-50 px-3 py-2.5">
          <p className="text-[11px] font-semibold text-orange-600">
            Closed
          </p>

          <p className="mt-0.5 text-stat font-semibold leading-none text-orange-600">
            <NumericValue>{counts.closed}</NumericValue>
          </p>
        </div>
      </section>

      {/* FILTERS */}
      <section className="flex min-w-0 max-w-full gap-2 overflow-x-auto pb-1">
        {(
          [
            ["ALL", "All"],
            ["PENDING_APPROVAL", "Pending"],
            ["PUBLISHED", "Published"],
            ["REJECTED", "Rejected"],
            ["CLOSED", "Closed"],
            ["CANCELLED", "Cancelled"],
          ] as [JobFilter, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setFilter(value);
              resetPage();
            }}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-label font-medium transition ${
              filter === value
                ? "bg-orange-600 text-white"
                : "border border-line-default bg-white text-content-secondary hover:bg-orange-50 hover:text-orange-600"
            }`}
          >
            {label}
          </button>
        ))}
      </section>

      {/* LOADING */}
      {loading ? (
        <section className="flex min-h-64 items-center justify-center rounded-2xl border border-line-default bg-white">
          <div className="flex items-center gap-3 text-xs font-semibold text-content-secondary sm:text-sm">
            <Loader2 size={19} className="animate-spin" />
            Loading your job posts...
          </div>
        </section>
      ) : !error && filteredJobs.length === 0 ? (
        /* EMPTY STATE */
        <section className="rounded-2xl border border-line-default bg-white p-8 text-center shadow-ui-card">
          <BriefcaseBusiness
            size={36}
            className="mx-auto text-content-muted"
          />

          <h2 className="mt-3 text-lg font-semibold text-brand-dark">
            No job posts found
          </h2>

          <p className="mt-2 text-xs text-content-muted sm:text-sm">
            {filter === "ALL"
              ? "Create your first job post to find suitable workers."
              : "No job posts are available in this status."}
          </p>

          <Link
            to="/contractor/post-job"
            className="mt-4 inline-flex rounded-lg bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-800 sm:text-sm"
          >
            Post a Job
          </Link>
        </section>
      ) : (
        <>
          {/* MOBILE / TABLET: stacked cards (no horizontal scrolling) */}
          <section className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:hidden">
            {paginatedJobs.map((job) => (
              <article
                key={job.id}
                className="min-w-0 rounded-xl border border-line-default bg-white p-3.5 shadow-ui-card"
              >
                {/* Title + status + actions */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3
                        className={`min-w-0 text-sm font-semibold text-brand-dark ${WRAP}`}
                      >
                        {job.job_title}
                      </h3>

                      {job.is_featured && (
                        <span className="rounded-full bg-status-warning-light px-1.5 py-0.5 text-[10px] font-semibold text-status-warning">
                          Featured
                        </span>
                      )}

                      {job.is_urgent && (
                        <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-600">
                          Urgent
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Top-right: job status and Actions */}
                  <div className="flex max-w-full flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex max-w-full whitespace-normal rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getStatusStyle(
                        job.status,
                      )}`}
                    >
                      {getStatusLabel(job.status)}
                    </span>

                    <JobActions
                      job={job}
                      actionJobId={actionJobId}
                      onAction={runAction}
                      onEdit={setEditingJob}
                    />
                  </div>
                </div>

                {/* Description */}
                {job.job_description && (
                  <p
                    className={`mt-1 line-clamp-2 text-xs text-content-muted ${WRAP}`}
                  >
                    {job.job_description}
                  </p>
                )}

                <ApplicationDetails job={job} />
                {/* Address */}
                <div className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-content-secondary">
                  <MapPin
                    size={14}
                    className="mt-0.5 shrink-0 text-orange-600"
                  />

                  <span className={`min-w-0 ${WRAP}`}>
                    {formatJobAddress(job)}
                  </span>
                </div>

                {/* Salary / vacancies / deadline / applicants */}
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line-default pt-3 text-xs">
                  <div className="col-span-2 min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                      Salary
                    </dt>
                    <dd className="mt-0.5 font-semibold text-status-success">
                      {getSalary(job)}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                      Vacancies
                    </dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 text-content-secondary">
                      <UsersRound
                        size={14}
                        className="shrink-0 text-orange-600"
                      />
                      {getVacancyLabel(job.number_of_vacancies)}
                    </dd>
                  </div>

                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                      Deadline
                    </dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 text-content-secondary">
                      <CalendarDays
                        size={14}
                        className="shrink-0 text-orange-600"
                      />
                      {formatDate(job.application_deadline)}
                    </dd>
                  </div>

                  <div className="col-span-2 min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-content-muted">
                      Applicants
                    </dt>
                    <dd className="mt-0.5">
                      <ApplicantCount job={job} />
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </section>

          {/* DESKTOP: table (wide screens only).
              table-fixed + column widths keep every column perfectly aligned
              and make the table fit the page without horizontal scrolling. */}
          <section className="hidden rounded-2xl border border-line-default bg-white shadow-ui-card xl:block">
            <table className="w-full table-fixed border-collapse text-left text-[11px]">
              <colgroup>
                <col className="w-[28%]" />
                <col className="w-[15%]" />
                <col className="w-[10%]" />
                <col className="w-[12%]" />
                <col className="w-[12%]" />
                <col className="w-[12%]" />
                <col className="w-[11%]" />
              </colgroup>

              <thead>
                <tr className="border-b border-line-default bg-surface-page">
                  <th className={`${TH_CLASS} rounded-tl-2xl`}>
                    Job Details
                  </th>

                  <th className={TH_CLASS}>Salary</th>

                  <th className={TH_CLASS}>Vacancies</th>

                  <th className={TH_CLASS}>Applicants</th>

                  <th className={TH_CLASS}>Deadline</th>

                  <th className={TH_CLASS}>Status</th>

                  <th className={`${TH_CLASS} rounded-tr-2xl`}>
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {paginatedJobs.map((job) => (
                  <tr
                    key={job.id}
                    className="border-b border-line-default last:border-b-0 hover:bg-orange-50/30"
                  >
                    {/* JOB: title, description, then address */}
                    <td className={TD_CLASS}>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p
                            className={`min-w-0 text-[13px] font-semibold leading-5 text-brand-dark ${WRAP}`}
                          >
                            {job.job_title}
                          </p>

                          {job.is_featured && (
                            <span className="rounded-full bg-status-warning-light px-1.5 py-0.5 text-[10px] font-semibold text-status-warning">
                              Featured
                            </span>
                          )}

                          {job.is_urgent && (
                            <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-600">
                              Urgent
                            </span>
                          )}
                        </div>

                        {job.job_description && (
                          <p className="mt-0.5 truncate text-[11px] text-content-muted">
                            {job.job_description}
                          </p>
                        )}

                        <ApplicationDetails job={job} />
                        {/* ADDRESS (below the job description) */}
                        <div className="mt-1 flex items-start gap-1.5 text-[11px] leading-4 text-content-secondary">
                          <MapPin
                            size={13}
                            className="mt-px shrink-0 text-orange-600"
                          />

                          <span className={`min-w-0 ${WRAP}`}>
                            {formatJobAddress(job)}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* SALARY */}
                    <td className={TD_CLASS}>
                      <p
                        className={`text-[11px] font-semibold leading-4 text-status-success ${WRAP}`}
                      >
                        {getSalary(job)}
                      </p>
                    </td>

                    {/* VACANCIES */}
                    <td className={TD_CLASS}>
                      <div className="flex items-center gap-1.5 text-[11px] text-content-secondary">
                        <UsersRound
                          size={13}
                          className="shrink-0 text-orange-600"
                        />
                        <span className="min-w-0">
                          {getVacancyLabel(job.number_of_vacancies)}
                        </span>
                      </div>
                    </td>

                    {/* APPLICANTS */}
                    <td className={TD_CLASS}>
                      <ApplicantCount job={job} compact />
                    </td>

                    {/* DEADLINE */}
                    <td className={TD_CLASS}>
                      <div className="flex items-center gap-1.5 text-[11px] text-content-secondary">
                        <CalendarDays
                          size={13}
                          className="shrink-0 text-orange-600"
                        />
                        <span className="min-w-0">
                          {formatDate(job.application_deadline)}
                        </span>
                      </div>
                    </td>

                    {/* STATUS */}
                    <td className={TD_CLASS}>
                      <span
                        className={`inline-flex max-w-full whitespace-normal rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusStyle(
                          job.status,
                        )}`}
                      >
                        {getStatusLabel(job.status)}
                      </span>
                    </td>

                    {/* ACTIONS */}
                    <td className={TD_CLASS}>
                      <JobActions
                        job={job}
                        actionJobId={actionJobId}
                        onAction={runAction}
                      onEdit={setEditingJob}
                        compact
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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