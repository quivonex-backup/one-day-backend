import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FocusEvent as ReactFocusEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, useNavigate } from "react-router";
import axios from "axios";

import {
  AlertCircle,
  ArrowLeft,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  X,
} from "lucide-react";

import useAuth from "../../hooks/useAuth";

import profileService, {
  validateIntroductionVideo,
  validateWorkExperience,
  type WorkExperience,
  type WorkExperiencePayload,
  type PostalLocation,
  type UpdateProfilePayload,
  type UserProfile,
} from "../../services/profileService";
import NumericValue from "../../components/common/NumericValue";
import {
  ADDRESS_PATTERN,
  LABEL_PATTERN,
  PERSON_NAME_PATTERN,
  getAge,
  isValidDateString,
  normalizeMultiline,
  normalizeSpaces,
  toLocalDateString,
  validateText,
  validateWholeNumber,
  yearsAgo,
} from "../../utils/validation";

// ==========================================
// TYPES
// ==========================================

type Gender = "" | "MALE" | "FEMALE" | "OTHER";

type SectionKey = "personal" | "contact" | "work";

interface ProfileForm {
  full_name: string;
  business_name: string;
  address: string;
  gender: Gender;
  date_of_birth: string | null;
  experience_years: string;
  profile_picture: File | null;
}

interface CompletionItem {
  key: string;
  label: string;
  done: boolean;
  editable: boolean;
  section: SectionKey | "photo" | null;
}

/** Keys match the `data-profile-field` attribute of each input. */
type ProfileField =
  | "name"
  | "gender"
  | "dob"
  | "address"
  | "experience"
  | "business";

type ProfileErrors = Partial<Record<ProfileField, string>>;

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

/**
 * Only report clearly invalid input immediately. Minimum length and
 * required-field errors are displayed when the field loses focus or on save.
 * The original text remains in the field so users can fix it themselves.
 */
function getImmediateFieldError(field: ProfileField, value: string): string {
  if (!value) return "";

  switch (field) {
    case "name":
      return PERSON_NAME_PATTERN.test(value)
        ? ""
        : "Name can contain only letters, spaces, periods, apostrophes and hyphens.";
    case "address":
      return ADDRESS_PATTERN.test(value)
        ? ""
        : "Address contains unsupported special characters.";
    case "business":
      return LABEL_PATTERN.test(value)
        ? ""
        : "Company name contains unsupported special characters.";
    case "experience":
      return /^\d+$/.test(value)
        ? ""
        : "Work experience must be a whole number (0 to 60).";
    default:
      return "";
  }
}

// ==========================================
// VALIDATION
// ==========================================

const PROFILE_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  businessMin: 2,
  businessMax: 150,
  addressMin: 5,
  addressMax: 1000,
  minAge: 18,
  maxAge: 80,
  maxExperience: 60,
  /** earliest age at which work experience can start */
  workStartAge: 14,
  photoMaxBytes: 5 * 1024 * 1024,
  resumeMaxBytes: 5 * 1024 * 1024,
} as const;

/** Fields that belong to each editable section. */
const SECTION_FIELDS: Record<SectionKey, ProfileField[]> = {
  personal: ["name", "gender", "dob"],
  contact: ["address"],
  work: ["experience", "business"],
};

/** The field that receives focus when a section opens. */
const DEFAULT_FIELD: Record<SectionKey, ProfileField> = {
  personal: "name",
  contact: "address",
  work: "experience",
};

const FIELD_ORDER: ProfileField[] = [
  "name",
  "gender",
  "dob",
  "address",
  "experience",
  "business",
];

/** Returns one message per invalid field; an empty object means valid. */
function validateProfileForm(form: ProfileForm): ProfileErrors {
  const errors: ProfileErrors = {};

  const nameError = validateText(form.full_name, {
    label: "Full name",
    required: true,
    min: PROFILE_LIMITS.nameMin,
    max: PROFILE_LIMITS.nameMax,
    letter: true,
    pattern: PERSON_NAME_PATTERN,
    patternMessage:
      "Name can contain only letters, spaces and . ' - (no numbers or symbols).",
  });

  if (nameError) errors.name = nameError;

  if (form.gender && !["MALE", "FEMALE", "OTHER"].includes(form.gender)) {
    errors.gender = "Please select a valid gender.";
  }

  // Date of birth (optional, but must be sensible when given).
  let age: number | null = null;

  if (form.date_of_birth) {
    if (!isValidDateString(form.date_of_birth)) {
      errors.dob = "Enter a valid date of birth.";
    } else if (form.date_of_birth > toLocalDateString(new Date())) {
      errors.dob = "Date of birth cannot be in the future.";
    } else {
      age = getAge(form.date_of_birth);

      if (age < PROFILE_LIMITS.minAge) {
        errors.dob = `You must be at least ${PROFILE_LIMITS.minAge} years old.`;
      } else if (age > PROFILE_LIMITS.maxAge) {
        errors.dob = "Please enter a valid date of birth.";
      }
    }
  }

  const addressError = validateText(form.address, {
    label: "Address",
    min: PROFILE_LIMITS.addressMin,
    max: PROFILE_LIMITS.addressMax,
    letter: true,
    pattern: ADDRESS_PATTERN,
    patternMessage:
      "Address can contain only letters, numbers, spaces and , . / - # ( ) & '",
  });

  if (addressError) errors.address = addressError;

  // Work experience: whole years, and not more than the person's working age.
  let experienceError = validateWholeNumber(form.experience_years, {
    label: "Work experience",
    min: 0,
    max: PROFILE_LIMITS.maxExperience,
  });

  if (!experienceError && form.experience_years.trim() !== "" && age !== null) {
    const maxPossible = Math.max(0, age - PROFILE_LIMITS.workStartAge);

    if (Number(form.experience_years) > maxPossible) {
      experienceError = `Work experience cannot be more than ${maxPossible} years for your age.`;
    }
  }

  if (experienceError) errors.experience = experienceError;

  const businessError = validateText(form.business_name, {
    label: "Company name",
    min: PROFILE_LIMITS.businessMin,
    max: PROFILE_LIMITS.businessMax,
    letter: true,
    pattern: LABEL_PATTERN,
    patternMessage:
      "Company name can contain only letters, numbers, spaces and & . ' ( ) -",
  });

  if (businessError) errors.business = businessError;

  return errors;
}

/** Checks a chosen profile photo. Returns an error message or "". */
function validatePhotoFile(file: File): string {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (
    !allowedTypes.includes(file.type) ||
    !/\.(jpe?g|png|webp)$/i.test(file.name)
  ) {
    return "Please choose a JPG, PNG, or WEBP image.";
  }

  if (file.size === 0) return "The selected image is empty.";

  if (file.size > PROFILE_LIMITS.photoMaxBytes) {
    return "Profile picture must be smaller than 5 MB.";
  }

  return "";
}

/** Checks a chosen resume file. Returns an error message or "". */
function validateResumeFile(file: File): string {
  if (!/\.(pdf|doc|docx)$/i.test(file.name)) {
    return "Please choose a PDF, DOC, or DOCX resume.";
  }

  if (file.size === 0) return "The selected resume file is empty.";

  if (file.size > PROFILE_LIMITS.resumeMaxBytes) {
    return "Resume file size must not exceed 5 MB.";
  }

  if (file.name.length > 150) {
    return "Resume file name is too long. Please rename the file.";
  }

  return "";
}

// ==========================================
// HELPERS
// ==========================================

// Forces long unbroken strings to wrap instead of stretching the layout.
const WRAP = "[overflow-wrap:anywhere]";

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;

    if (typeof data?.message === "string") {
      return data.message;
    }

    if (data?.errors && typeof data.errors === "object") {
      return Object.entries(data.errors)
        .map(([field, value]) => {
          const text = Array.isArray(value) ? value.join(", ") : String(value);

          return `${field.replace(/_/g, " ")}: ${text}`;
        })
        .join(" | ");
    }

    if (error.response?.status === 401) {
      return "Your session has expired. Please log in again.";
    }

    if (!error.response) {
      return "Unable to connect to the server.";
    }
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function isUserProfile(value: unknown): value is UserProfile {
  return (
    value !== null &&
    typeof value === "object" &&
    "full_name" in value &&
    "email" in value
  );
}

// Supports both backend response formats:
// 1. { success, message, data: profile }
// 2. profile directly
function getProfileFromResponse(response: unknown): UserProfile {
  if (
    response !== null &&
    typeof response === "object" &&
    "data" in response &&
    isUserProfile(response.data)
  ) {
    return response.data;
  }

  if (isUserProfile(response)) {
    return response;
  }

  throw new Error("Profile data was not received from the server.");
}

function formatDate(date: string | null): string {
  if (!date) return "Not added";

  const value = new Date(`${date}T00:00:00`);

  if (Number.isNaN(value.getTime())) {
    return date;
  }

  return value.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatGender(gender?: string | null): string {
  if (!gender) return "Not added";

  return gender.charAt(0).toUpperCase() + gender.slice(1).toLowerCase();
}

function formatExperience(years?: number | null): string {
  if (years === null || years === undefined) return "Not added";
  if (years === 0) return "Fresher";

  return `${years} ${years === 1 ? "year" : "years"}`;
}

function getCompletionItems(profile: UserProfile): CompletionItem[] {
  return [
    {
      key: "name",
      label: "Full name",
      done: Boolean(profile.full_name?.trim()),
      editable: true,
      section: "personal",
    },
    {
      key: "email",
      label: "Email address",
      done: Boolean(profile.email?.trim()),
      editable: false,
      section: null,
    },
    {
      key: "mobile",
      label: "Mobile number",
      done: Boolean(profile.mobile_number?.trim()),
      editable: false,
      section: null,
    },
    {
      key: "gender",
      label: "Gender",
      done: Boolean(profile.gender?.trim()),
      editable: true,
      section: "personal",
    },
    {
      key: "dob",
      label: "Date of birth",
      done: Boolean(profile.date_of_birth),
      editable: true,
      section: "personal",
    },
    {
      key: "address",
      label: "Address",
      done: Boolean(profile.address?.trim()),
      editable: true,
      section: "contact",
    },
    {
      key: "experience",
      label: "Work experience",
      done:
        profile.experience_years !== null &&
        profile.experience_years !== undefined,
      editable: true,
      section: "work",
    },
    {
      key: "photo",
      label: "Profile photo",
      done: Boolean(profile.profile_picture),
      editable: true,
      section: "photo",
    },
  ];
}

function getProfileCompletion(profile: UserProfile): number {
  const items = getCompletionItems(profile);

  return Math.round(
    (items.filter((item) => item.done).length / items.length) * 100,
  );
}

function createForm(profile: UserProfile): ProfileForm {
  const gender: Gender =
    profile.gender === "MALE" ||
    profile.gender === "FEMALE" ||
    profile.gender === "OTHER"
      ? profile.gender
      : "";

  return {
    full_name: profile.full_name || "",
    business_name: profile.business_name || "",
    address: profile.address || "",
    gender,
    date_of_birth: profile.date_of_birth || null,
    experience_years:
      profile.experience_years === null ||
      profile.experience_years === undefined
        ? ""
        : String(profile.experience_years),
    profile_picture: null,
  };
}

/** True when the form differs from the saved profile (or a photo is pending). */
function isFormDirty(form: ProfileForm, profile: UserProfile): boolean {
  const saved = createForm(profile);

  return (
    form.profile_picture !== null ||
    form.full_name !== saved.full_name ||
    form.business_name !== saved.business_name ||
    form.address !== saved.address ||
    form.gender !== saved.gender ||
    form.date_of_birth !== saved.date_of_birth ||
    form.experience_years !== saved.experience_years
  );
}

// 16px on mobile stops iPhones from zooming in when a field is focused.
const inputBase =
  "w-full rounded-lg border bg-white px-3 py-2.5 text-base text-content-primary outline-none transition placeholder:text-content-muted focus:ring-2 disabled:bg-surface-page disabled:text-content-muted sm:text-[13px]";

/** Input classes; turns red when the field has a visible error. */
function inputClass(error?: string): string {
  return `${inputBase} ${
    error
      ? "border-status-danger focus:border-status-danger focus:ring-status-danger-light"
      : "border-line-default focus:border-brand-primary focus:ring-brand-light"
  }`;
}

const NAV_SECTIONS: {
  id: string;
  label: string;
  shortLabel: string;
  icon: ReactNode;
}[] = [
  {
    id: "personal",
    label: "Personal details",
    shortLabel: "Personal",
    icon: <UserRound size={16} />,
  },
  {
    id: "contact",
    label: "Contact & address",
    shortLabel: "Contact",
    icon: <MapPin size={16} />,
  },
  {
    id: "work",
    label: "Work details",
    shortLabel: "Work",
    icon: <BriefcaseBusiness size={16} />,
  },
  {
    id: "resume",
    label: "Resume",
    shortLabel: "Resume",
    icon: <FileText size={16} />,
  },
];

const EXPERIENCE_SHORTCUTS: { value: string; label: string }[] = [
  { value: "0", label: "Fresher" },
  { value: "1", label: "1 yr" },
  { value: "2", label: "2 yrs" },
  { value: "3", label: "3 yrs" },
  { value: "5", label: "5 yrs" },
  { value: "10", label: "10+ yrs" },
];

// ==========================================
// SMALL HOOKS + UI PIECES
// ==========================================

// counts the number up smoothly whenever the target changes
function useCountUp(target: number): number {
  const [value, setValue] = useState(0);
  const valueRef = useRef(0);

  useEffect(() => {
    const from = valueRef.current;
    const startedAt = performance.now();
    const duration = 700;
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (target - from) * eased);

      valueRef.current = next;
      setValue(next);

      if (progress < 1) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    frame = window.requestAnimationFrame(tick);

    return () => window.cancelAnimationFrame(frame);
  }, [target]);

  return value;
}

/** Popup message pinned to the top of the screen. */
function Toast({
  toast,
  onClose,
}: {
  toast: ToastState;
  onClose: () => void;
}) {
  const styles: Record<ToastType, string> = {
    success: "border-status-success/20 bg-status-success-light text-status-success",
    error: "border-status-danger/20 bg-status-danger-light text-status-danger",
    info: "border-brand-primary/20 bg-brand-light text-brand-dark",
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
      className={`fixed inset-x-3 top-3 z-[120] mx-auto flex max-w-md items-start gap-2.5 rounded-xl border p-3 text-xs font-semibold shadow-lg sm:inset-x-auto sm:right-4 sm:top-4 sm:mx-0 sm:w-96 sm:text-sm ${styles[toast.type]}`}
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
      className="fixed inset-0 z-[110] flex items-end justify-center bg-brand-dark/60 p-3 sm:items-center sm:p-4"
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
          className="text-base font-semibold text-content-primary"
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
            className="w-full rounded-lg border border-line-default bg-white px-4 py-2.5 text-xs font-semibold text-content-secondary transition hover:bg-surface-page sm:w-auto sm:text-sm"
          >
            {dialog.cancelLabel}
          </button>

          <button
            type="button"
            onClick={() => {
              dialog.onConfirm();
              onClose();
            }}
            className="w-full rounded-lg bg-brand-primary px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-hover sm:w-auto sm:text-sm"
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoTile({
  icon,
  label,
  value,
  empty,
  breakAll,
  onAdd,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  empty?: boolean;
  breakAll?: boolean;
  onAdd?: () => void;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-line-default bg-surface-page/50 px-3 py-3 transition hover:border-brand-primary/20">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-primary">
        {icon}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-content-muted">{label}</p>

        {empty && onAdd ? (
          <button
            type="button"
            onClick={onAdd}
            className="mt-1 inline-flex items-center gap-1 rounded-full bg-employer-light px-2.5 py-1 text-xs font-semibold text-employer-primary transition hover:bg-employer-light"
          >
            <Plus size={13} />
            Add {label.toLowerCase()}
          </button>
        ) : (
          <p
            className={`mt-0.5 text-[13px] font-semibold ${
              empty ? "text-content-muted" : "text-content-primary"
            } ${breakAll ? "break-all" : WRAP}`}
          >
            {value}
          </p>
        )}
      </div>
    </div>
  );
}

function SectionCard({
  id,
  title,
  description,
  icon,
  editing,
  disabled,
  onEdit,
  children,
}: {
  id: string;
  title: string;
  description: string;
  icon: ReactNode;
  editing: boolean;
  disabled?: boolean;
  onEdit?: () => void;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      tabIndex={-1}
      className={`min-w-0 scroll-mt-44 rounded-2xl border bg-white p-3 shadow-ui-card outline-none transition sm:p-4 lg:scroll-mt-32 ${
        editing
          ? "border-brand-primary/40 ring-4 ring-brand-light"
          : "border-line-default"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-dark text-white">
            {icon}
          </span>

          <div className="min-w-0">
            <h3 className="text-card-title font-semibold text-brand-dark">{title}</h3>
            <p className="text-xs text-content-muted">{description}</p>
          </div>
        </div>

        {onEdit && !editing && (
          <button
            type="button"
            onClick={onEdit}
            disabled={disabled}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line-default px-3 py-1.5 text-xs font-semibold text-brand-hover transition hover:border-brand-primary/40 hover:bg-brand-light disabled:opacity-50 sm:px-3.5 sm:py-2 sm:text-sm"
          >
            <Pencil size={14} />
            Edit
          </button>
        )}
      </div>

      <div className="mt-4">{children}</div>
    </section>
  );
}

function FieldLabel({
  children,
  hint,
}: {
  children: ReactNode;
  hint?: string;
}) {
  return (
    <span className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-semibold text-content-secondary">
      {children}
      {hint && (
        <span className="text-xs font-normal text-content-muted">{hint}</span>
      )}
    </span>
  );
}

function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;

  return (
    <span
      id={id}
      role="alert"
      className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-status-danger"
    >
      <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span className={`min-w-0 ${WRAP}`}>{message}</span>
    </span>
  );
}

// Additional profile sections use independent forms and preserve existing profile edits.
const actionButton = "rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50";
const secondaryButton = "rounded-lg border border-line-default px-4 py-2.5 text-sm font-semibold text-content-secondary hover:bg-surface-page disabled:opacity-50";

function AdditionalProfileSections({ profile, onProfile, disabled }: {
  profile: UserProfile;
  onProfile: (profile: UserProfile) => void;
  disabled: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [progress, setProgress] = useState(0);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [history, setHistory] = useState<WorkExperience[]>(profile.work_experiences ?? []);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [reload, setReload] = useState(0);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [entry, setEntry] = useState<WorkExperiencePayload | null>(null);
  const [entryErrors, setEntryErrors] = useState<Record<string, string>>({});
  const [pincode, setPincode] = useState(profile.pincode ?? "");
  const [district, setDistrict] = useState(profile.city ?? "");
  const [state, setState] = useState(profile.state ?? "");
  const [options, setOptions] = useState<PostalLocation[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [manualAllowed, setManualAllowed] = useState(false);
  const [verifiedPin, setVerifiedPin] = useState("");
  const blocked = disabled || busy;

  useEffect(() => {
    let active = true;
    setHistoryLoading(true);
    setHistoryError("");
    profileService.getWorkExperiences().then((rows) => {
      if (active) setHistory(rows);
    }).catch((err: unknown) => {
      if (active) setHistoryError(getErrorMessage(err));
    }).finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [reload]);

  async function run(task: () => Promise<void>, success: string) {
    if (blocked) return;
    setBusy(true);
    setFailure("");
    setMessage("");
    try { await task(); setMessage(success); }
    catch (err: unknown) { setFailure(getErrorMessage(err)); }
    finally { setBusy(false); }
  }

  function openEntry(item?: WorkExperience) {
    setEditingId(item?.id ?? null);
    setEntry(item ? { company_name: item.company_name, job_title: item.job_title,
      start_date: item.start_date, end_date: item.end_date, is_current: item.is_current,
      description: item.description } : { company_name: "", job_title: "", start_date: "",
      end_date: null, is_current: false, description: "" });
    setEntryErrors({});
  }

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!entry || blocked) return;
    const errors = validateWorkExperience(entry);
    setEntryErrors(errors);
    if (Object.keys(errors).length) return;
    await run(async () => {
      const saved = editingId === null ? await profileService.createWorkExperience(entry)
        : await profileService.updateWorkExperience(editingId, entry);
      setHistory((previous) => [saved, ...previous.filter((item) => item.id !== saved.id)]);
      setEntry(null);
      setEditingId(null);
    }, "Work experience saved.");
  }

  async function lookup() {
    setOptions([]); setSelected(null); setManualAllowed(false); setVerifiedPin("");
    await run(async () => {
      const result = await profileService.lookupPincode(pincode);
      setOptions(result.options);
      setManualAllowed(result.manual_entry_allowed && result.options.length === 0);
      setVerifiedPin(pincode.trim());
      if (result.options.length === 1) setSelected(result.options[0].id);
    }, "Pincode lookup completed.");
  }

  return <>
    {disabled && <p className="rounded-xl bg-status-warning-light p-3 text-sm text-status-warning">Finish your current profile edit before updating these sections.</p>}
    {failure && <p role="alert" className="rounded-xl bg-status-danger-light p-3 text-sm text-status-danger">{failure}</p>}
    {message && <p role="status" className="rounded-xl bg-status-success-light p-3 text-sm text-status-success">{message}</p>}
    <SectionCard id="location-details" title="Postal location" description="Find your district and state using your pincode." icon={<MapPin size={19} />} editing={false}>
      <p className="mb-3 text-sm text-content-secondary">Saved location: {[profile.postal_location?.post_office, profile.city, profile.state, profile.pincode].filter(Boolean).join(", ") || "Not added"}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1"><FieldLabel>Pincode</FieldLabel><input className={inputClass()} inputMode="numeric" maxLength={6} value={pincode} disabled={blocked} onChange={(e) => { setPincode(e.target.value.replace(/\D/g, "")); setVerifiedPin(""); setOptions([]); setSelected(null); setManualAllowed(false); }} /></label>
        <button type="button" className={actionButton} disabled={blocked || !/^\d{6}$/.test(pincode)} onClick={() => void lookup()}>Find location</button>
      </div>
      {options.length > 0 && <label className="mt-3 block"><FieldLabel>Post office / village</FieldLabel><select className={inputClass()} disabled={blocked} value={selected ?? ""} onChange={(e) => setSelected(e.target.value ? Number(e.target.value) : null)}><option value="">Select post office</option>{options.map((item) => <option key={item.id} value={item.id}>{item.post_office}, {item.district_name}, {item.state_name}</option>)}</select></label>}
      {manualAllowed && verifiedPin === pincode && <div className="mt-3 grid gap-3 sm:grid-cols-2"><p className="sm:col-span-2 text-sm text-status-warning">No official postal records found. Enter your district and state manually.</p><label><FieldLabel>District</FieldLabel><input className={inputClass()} maxLength={100} disabled={blocked} value={district} onChange={(e) => setDistrict(e.target.value)} /></label><label><FieldLabel>State</FieldLabel><input className={inputClass()} maxLength={100} disabled={blocked} value={state} onChange={(e) => setState(e.target.value)} /></label></div>}
      {verifiedPin === pincode && (selected !== null || manualAllowed) && <button type="button" className={`${actionButton} mt-3`} disabled={blocked || (manualAllowed && (district.trim().length < 2 || state.trim().length < 2))} onClick={() => void run(async () => { const updated = await profileService.updateLocation(manualAllowed ? { postal_location_id: null, manual_location: true, manual_pincode: pincode, manual_district: district, manual_state: state } : { postal_location_id: selected }); onProfile(updated); setVerifiedPin(""); setOptions([]); setManualAllowed(false); setSelected(null); }, "Location saved.")}>Save location</button>}
    </SectionCard>
    <SectionCard id="work-history" title="Employment history" description="Add previous or current employment to your profile." icon={<BriefcaseBusiness size={19} />} editing={Boolean(entry)}>
      {historyLoading ? <p role="status">Loading work experience...</p> : historyError ? <div role="alert" className="text-status-danger">{historyError} <button type="button" className="underline" onClick={() => setReload((n) => n + 1)}>Retry</button></div> : history.length === 0 ? <p className="text-content-muted">No employment history added yet.</p> : <div className="space-y-3">{history.map((item) => <article key={item.id} className="rounded-xl border border-line-default p-4"><h4 className="font-semibold text-content-primary">{item.job_title}</h4><p className="text-content-secondary">{item.company_name}</p><p className="mt-1 text-xs text-content-muted">{formatDate(item.start_date)} – {item.is_current ? "Present" : formatDate(item.end_date)}</p>{item.description && <p className="mt-2 whitespace-pre-wrap break-words">{item.description}</p>}<div className="mt-3 flex gap-2"><button type="button" className={secondaryButton} disabled={blocked || Boolean(entry)} onClick={() => openEntry(item)}>Edit</button><button type="button" className={secondaryButton} disabled={blocked || Boolean(entry)} onClick={() => { if (window.confirm(`Delete work experience at ${item.company_name}?`)) void run(async () => { await profileService.deleteWorkExperience(item.id); setHistory((rows) => rows.filter((row) => row.id !== item.id)); }, "Work experience deleted."); }}>Delete</button></div></article>)}</div>}
      {!entry && <button type="button" className={`${actionButton} mt-3`} disabled={blocked || historyLoading} onClick={() => openEntry()}>Add work experience</button>}
      {entry && <form onSubmit={saveEntry} noValidate className="mt-4 space-y-3 rounded-xl border border-brand-primary/20 p-4"><h4 className="font-semibold">{editingId === null ? "Add employment" : "Edit employment"}</h4><fieldset disabled={blocked} className="grid gap-3 sm:grid-cols-2">
        <label><FieldLabel>Company name</FieldLabel><input className={inputClass(entryErrors.company_name)} maxLength={200} value={entry.company_name} onChange={(e) => setEntry({...entry, company_name: e.target.value})} /><FieldError message={entryErrors.company_name} /></label>
        <label><FieldLabel>Job title</FieldLabel><input className={inputClass(entryErrors.job_title)} maxLength={150} value={entry.job_title} onChange={(e) => setEntry({...entry, job_title: e.target.value})} /><FieldError message={entryErrors.job_title} /></label>
        <label><FieldLabel>Start date</FieldLabel><input type="date" className={inputClass(entryErrors.start_date)} max={toLocalDateString(new Date())} value={entry.start_date} onChange={(e) => setEntry({...entry, start_date: e.target.value})} /><FieldError message={entryErrors.start_date} /></label>
        <label><FieldLabel>End date</FieldLabel><input type="date" className={inputClass(entryErrors.end_date)} disabled={entry.is_current} min={entry.start_date || undefined} value={entry.end_date ?? ""} onChange={(e) => setEntry({...entry, end_date: e.target.value || null})} /><FieldError message={entryErrors.end_date} /></label>
        <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" checked={entry.is_current} onChange={(e) => setEntry({...entry, is_current: e.target.checked, end_date: e.target.checked ? null : entry.end_date})} /> Currently working here</label>
        <label className="sm:col-span-2"><FieldLabel>Description</FieldLabel><textarea className={inputClass(entryErrors.description)} rows={4} maxLength={2000} value={entry.description ?? ""} onChange={(e) => setEntry({...entry, description: e.target.value})} /><FieldError message={entryErrors.description} /></label>
      </fieldset><div className="flex gap-2"><button className={actionButton} disabled={blocked} type="submit">Save experience</button><button className={secondaryButton} disabled={blocked} type="button" onClick={() => setEntry(null)}>Cancel</button></div></form>}
    </SectionCard>
    <SectionCard id="introduction-video" title="Introduction video" description="Optional MP4 or WebM video, up to 20 MB." icon={<Camera size={19} />} editing={false}>
      {profile.introduction_video ? <video key={profile.introduction_video} src={profile.introduction_video} controls preload="metadata" className="max-h-80 w-full rounded-xl bg-brand-dark" /> : <p className="text-content-muted">No introduction video uploaded.</p>}
      <label className="mt-3 block"><FieldLabel>Choose video</FieldLabel><input type="file" accept=".mp4,.webm,video/mp4,video/webm" disabled={blocked} className={inputClass()} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; setVideoFile(null); setFailure(""); if (!file) return; const issue = validateIntroductionVideo(file); if (issue) setFailure(issue); else setVideoFile(file); }} /></label>
      {videoFile && <p className="mt-2 break-all text-sm">Selected: {videoFile.name}</p>}
      {busy && videoFile && <progress className="mt-3 w-full" max={100} value={progress} aria-label="Video upload progress" />}
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={actionButton} disabled={blocked || !videoFile} onClick={() => { if (!videoFile) return; if (profile.introduction_video && !window.confirm("Replace your introduction video?")) return; setProgress(0); void run(async () => { onProfile(await profileService.uploadIntroductionVideo(videoFile, setProgress)); setVideoFile(null); }, "Introduction video uploaded."); }}>{profile.introduction_video ? "Replace video" : "Upload video"}</button></div>
    </SectionCard>
  </>;
}

// ==========================================
// PROFILE PAGE
// ==========================================

export default function Profile() {
  const navigate = useNavigate();

  const {
    loading: authLoading,
    authenticated,
    email: sessionEmail,
  } = useAuth();

  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [loading, setLoading] = useState(true);
  const [editingSection, setEditingSection] = useState<SectionKey | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [draggingResume, setDraggingResume] = useState(false);
  const [focusField, setFocusField] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState("personal");
  const [error, setError] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState | null>(null);

  // Inline errors show once a field was visited or the user tried to save.
  const [touched, setTouched] = useState<
    Partial<Record<ProfileField, boolean>>
  >({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  // Live errors show instantly when invalid characters are typed or pasted.
  const [liveErrors, setLiveErrors] = useState<ProfileErrors>({});

  const [form, setForm] = useState<ProfileForm>({
    full_name: "",
    business_name: "",
    address: "",
    gender: "",
    date_of_birth: null,
    experience_years: "",
    profile_picture: null,
  });

  const [imagePreview, setImagePreview] = useState("");
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef("");

  // True when there are edits that have not been saved yet.
  const dirty = profile ? isFormDirty(form, profile) : false;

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

  // warn before closing or refreshing the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () =>
      window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (!photoViewerOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPhotoViewerOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [photoViewerOpen]);

  const clearPreview = () => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = "";
    }

    setImagePreview("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const resetValidation = () => {
    setTouched({});
    setSubmitAttempted(false);
    setLiveErrors({});
  };

  const loadProfile = async () => {
    setLoading(true);
    setError("");

    try {
      const result = await profileService.getProfile();

      const loadedProfile = getProfileFromResponse(result);

      setProfile(loadedProfile);
      setForm(createForm(loadedProfile));
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authenticated) {
      setLoading(false);
      return;
    }

    void loadProfile();
  }, [authenticated]);

  // release the temporary image URL when leaving the page
  useEffect(() => {
    return () => {
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
    };
  }, []);

  // Focus the correct input when a profile section opens or fails validation.
  // Scroll the section below the sticky navigation before moving keyboard focus.
  useEffect(() => {
    if (!editingSection || !focusField) return;

    const frame = window.requestAnimationFrame(() => {
      const section = document.getElementById(editingSection);
      const field = section?.querySelector<HTMLElement>(
        `[data-profile-field="${focusField}"]`,
      );
      section?.scrollIntoView({ behavior: "smooth", block: "start" });
      field?.focus({ preventScroll: true });
      setFocusField(null);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [editingSection, focusField]);

  // highlight the section that is currently on screen
  const hasProfile = Boolean(profile);

  useEffect(() => {
    if (!hasProfile) return;

    const targets = NAV_SECTIONS.map((section) =>
      document.getElementById(section.id),
    ).filter((element): element is HTMLElement => element !== null);

    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible[0]) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: "-25% 0px -60% 0px" },
    );

    targets.forEach((target) => observer.observe(target));

    return () => observer.disconnect();
  }, [hasProfile]);

  // must stay above the early returns below (rules of hooks)
  const animatedCompletion = useCountUp(
    profile ? getProfileCompletion(profile) : 0,
  );

  // All current errors, and the subset that should be visible to the user.
  const errors = validateProfileForm(form);

  const shown: ProfileErrors = {};

  (Object.keys(errors) as ProfileField[]).forEach((field) => {
    if (submitAttempted || touched[field]) shown[field] = errors[field];
  });
  // Immediate invalid-character errors take precedence over blur-only rules.
  (Object.keys(liveErrors) as ProfileField[]).forEach((field) => {
    if (liveErrors[field]) shown[field] = liveErrors[field];
  });

  const openSection = (section: SectionKey | "photo", field?: string) => {
    if (!profile) return;

    if (section === "photo") {
      fileInputRef.current?.click();
      return;
    }

    // Already editing this section: just move focus, keep what was typed.
    if (editingSection === section) {
      setFocusField(field || DEFAULT_FIELD[section]);
      return;
    }

    const proceed = () => {
      clearPreview();
      resetValidation();
      setForm(createForm(profile));
      setError("");
      setFocusField(field || DEFAULT_FIELD[section]);
      setEditingSection(section);
    };

    if (dirty) {
      setConfirmDialog({
        title: "Discard unsaved changes?",
        message:
          "You have changes that are not saved. Opening another section will discard them.",
        confirmLabel: "Discard and continue",
        cancelLabel: "Keep editing",
        onConfirm: proceed,
      });
      return;
    }

    proceed();
  };

  const scrollToProfileSection = (id: string): void => {
    const section = document.getElementById(id);
    if (!section) return;

    setActiveSection(id);
    // Focus the section for keyboard/screen-reader users without an
    // unexpected second scroll. The sticky stepper stays visible.
    section.focus({ preventScroll: true });
    section.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const cancelEditing = () => {
    if (!profile) return;

    clearPreview();
    resetValidation();
    setForm(createForm(profile));
    setError("");
    setFocusField(null);
    setEditingSection(null);
  };

  // Cancel button: ask first when there is something to lose.
  const requestCancelEditing = () => {
    if (dirty) {
      setConfirmDialog({
        title: "Discard your changes?",
        message: "Your edits have not been saved and will be lost.",
        confirmLabel: "Discard changes",
        cancelLabel: "Keep editing",
        onConfirm: cancelEditing,
      });
      return;
    }

    cancelEditing();
  };

  /**
   * Update a text field without removing the invalid characters. Validation
   * messages are visible in red immediately for unsupported characters.
   * No backend service or payload is changed.
   */
  const handleTextFieldChange = (
    field: "name" | "address" | "business" | "experience",
    value: string,
  ): void => {
    const formKey = {
      name: "full_name",
      address: "address",
      business: "business_name",
      experience: "experience_years",
    } as const;

    setForm((previous) => ({ ...previous, [formKey[field]]: value }));

    const immediateError = getImmediateFieldError(field, value);
    setLiveErrors((previous) => {
      if (immediateError === (previous[field] ?? "")) return previous;
      const next = { ...previous };
      if (immediateError) next[field] = immediateError;
      else delete next[field];
      return next;
    });
    setError("");
  };

  /**
   * One blur handler per form: marks the field as visited (so its error
   * can show) and cleans up extra spaces in text fields.
   * Uses a DOM type guard, not an unsafe multiline TypeScript assertion.
   */
  const handleFieldBlur = (event: ReactFocusEvent<HTMLFormElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const field = FIELD_ORDER.find(
      (key) => key === target.dataset.profileField,
    );

    if (!field) return;

    setTouched((previous) =>
      previous[field] ? previous : { ...previous, [field]: true },
    );

    if (field === "name") {
      setForm((previous) => {
        const cleaned = normalizeSpaces(previous.full_name);

        return cleaned === previous.full_name
          ? previous
          : { ...previous, full_name: cleaned };
      });
    }

    if (field === "business") {
      setForm((previous) => {
        const cleaned = normalizeSpaces(previous.business_name);

        return cleaned === previous.business_name
          ? previous
          : { ...previous, business_name: cleaned };
      });
    }

    if (field === "address") {
      setForm((previous) => {
        const cleaned = normalizeMultiline(previous.address);

        return cleaned === previous.address
          ? previous
          : { ...previous, address: cleaned };
      });
    }
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const photoError = validatePhotoFile(file);

    if (photoError) {
      showToast("error", photoError);
      event.target.value = "";
      return;
    }

    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
    }

    const previewUrl = URL.createObjectURL(file);

    previewRef.current = previewUrl;
    setImagePreview(previewUrl);

    setForm((previous) => ({
      ...previous,
      profile_picture: file,
    }));

    setError("");
  };

  const doUploadResume = async (file: File) => {
    setUploadingResume(true);
    setError("");

    try {
      const updatedProfile = await profileService.uploadResume(file);
      setProfile(updatedProfile);
      showToast("success", "Resume uploaded successfully.");
    } catch (err: unknown) {
      showToast("error", getErrorMessage(err));
    } finally {
      setUploadingResume(false);
    }
  };

  const uploadResumeFile = async (file: File) => {
    const resumeError = validateResumeFile(file);

    if (resumeError) {
      showToast("error", resumeError);
      return;
    }

    // Replacing an existing resume needs a confirmation.
    if (profile?.resume) {
      setConfirmDialog({
        title: "Replace your resume?",
        message: `Your current resume will be replaced with "${file.name}".`,
        confirmLabel: "Replace resume",
        cancelLabel: "Cancel",
        onConfirm: () => void doUploadResume(file),
      });
      return;
    }

    await doUploadResume(file);
  };

  const handleResumeChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    await uploadResumeFile(file);
  };

  const handleResumeDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDraggingResume(false);

    if (uploadingResume) return;

    const file = event.dataTransfer.files?.[0];

    if (!file) return;

    await uploadResumeFile(file);
  };

  // Open the next form with the freshly saved values, not the previous profile.
  const openNextSectionAfterSave = (section: SectionKey): void => {
    resetValidation();
    setEditingSection(section);
    setFocusField(DEFAULT_FIELD[section]);
  };

  const handleSave = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();

    if (saving || !profile) return;

    setSubmitAttempted(true);

    // Only check the fields of the section being edited. When only a new
    // photo is being saved, the name (required by the server) is checked.
    const fieldsToCheck: ProfileField[] = editingSection
      ? SECTION_FIELDS[editingSection]
      : ["name"];

    const firstInvalid = FIELD_ORDER.find(
      (field) => fieldsToCheck.includes(field) && errors[field],
    );

    if (firstInvalid) {
      if (editingSection) {
        setError("Please correct the highlighted fields and try again.");
        setFocusField(firstInvalid);
      } else {
        showToast("error", errors[firstInvalid] ?? "Please check your details.");
      }

      return;
    }

    // Nothing changed: skip the server call.
    if (!dirty) {
      showToast("info", "No changes to save.");

      if (editingSection) {
        cancelEditing();
      }

      return;
    }

    const fullName = normalizeSpaces(form.full_name);

    const experienceYears =
      form.experience_years.trim() === ""
        ? null
        : Number(form.experience_years);

    const savedSection = editingSection;
    setSaving(true);
    setError("");

    try {
      const payload: UpdateProfilePayload = {
        full_name: fullName,
        business_name: normalizeSpaces(form.business_name),
        address: normalizeMultiline(form.address),
        gender: form.gender as UpdateProfilePayload["gender"],
        date_of_birth: form.date_of_birth,
        experience_years: experienceYears,
        profile_picture: form.profile_picture,
      };

      const result = await profileService.updateProfile(payload);

      const updatedProfile = getProfileFromResponse(result);

      setProfile(updatedProfile);
      setForm(createForm(updatedProfile));

      clearPreview();
      resetValidation();
      setFocusField(null);
      setEditingSection(null);

      showToast("success", "Profile updated successfully.");

      // After completing a section, guide the user to the next section.
      // No automatic submission or forced file picker.
      const nextSection: Record<SectionKey, SectionKey | "resume"> = {
        personal: "contact",
        contact: "work",
        work: "resume",
      };
      if (savedSection) {
        const next = nextSection[savedSection];
        window.requestAnimationFrame(() => {
          setActiveSection(next);
          document.getElementById(next)?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
          if (next === "resume") {
            document
              .getElementById("resume-upload-button")
              ?.focus({ preventScroll: true });
          } else {
            openNextSectionAfterSave(next);
          }
        });
      }
    } catch (err: unknown) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------
  // STATES: loading, logged out, failed
  // ------------------------------------------

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center gap-3 bg-surface-page px-4">
        <Loader2 size={24} className="animate-spin text-brand-primary" />

        <span className="text-xs font-semibold text-content-secondary sm:text-sm">
          Loading your profile...
        </span>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center bg-surface-page px-4">
        <div className="w-full max-w-md rounded-3xl border border-line-default bg-white p-6 text-center shadow-ui-card sm:p-8">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-light text-brand-primary">
            <ShieldCheck size={32} />
          </span>

          <h1 className="mt-5 text-page-title font-semibold text-brand-dark">
            Log in to see your profile
          </h1>

          <p className="mt-3 text-xs leading-6 text-content-muted sm:text-sm">
            Your profile, applications and saved details are available after
            you log in.
          </p>

          <button
            type="button"
            onClick={() => navigate("/login")}
            className="mt-6 w-full rounded-xl bg-brand-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            Go to login
          </button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-2xl border border-status-danger/20 bg-status-danger-light p-5 sm:p-6">
          <div className="flex items-center gap-3 text-status-danger">
            <AlertCircle size={23} className="shrink-0" />

            <h1 className="font-semibold">Profile could not be loaded</h1>
          </div>

          <p className={`mt-3 text-xs text-status-danger sm:text-sm ${WRAP}`}>
            {error || "Please try again."}
          </p>

          <button
            type="button"
            onClick={() => void loadProfile()}
            className="mt-5 rounded-xl bg-status-danger px-4 py-2.5 text-sm font-semibold text-white hover:bg-status-danger"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  // ------------------------------------------
  // DERIVED VALUES
  // ------------------------------------------

  const displayedImage = imagePreview || profile.profile_picture;

  const accountEmail = profile.email || sessionEmail || "Email not available";

  const initial = (profile.full_name || accountEmail).charAt(0).toUpperCase();

  const completion = getProfileCompletion(profile);
  const completionItems = getCompletionItems(profile);
  const suggestions = completionItems.filter(
    (item) => !item.done && item.editable && item.section !== null,
  );

  // Used to color the connector lines after completed sections.
  const completedProfileSteps = [
    Boolean(profile.full_name?.trim()),
    Boolean(profile.address?.trim()),
    (profile.experience_years !== null &&
      profile.experience_years !== undefined) ||
      Boolean(profile.business_name?.trim()),
    Boolean(profile.resume),
  ];

  const completedStepCount = completedProfileSteps.filter(Boolean).length;

  const currentStepIndex = Math.max(
    0,
    NAV_SECTIONS.findIndex((item) => item.id === activeSection),
  );

  const hasPendingPhoto = Boolean(form.profile_picture);
  const isEditing = editingSection !== null;

  // Date-of-birth limits for the date picker (18 to 80 years old).
  const latestDob = yearsAgo(PROFILE_LIMITS.minAge);
  const earliestDob = yearsAgo(PROFILE_LIMITS.maxAge);

  // const strengthLabel =
  //   completion === 100
  //     ? "Excellent"
  //     : completion >= 75
  //       ? "Strong"
  //       : completion >= 50
  //         ? "Good start"
  //         : "Just getting started";

  const errorBox = error ? (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-status-danger/20 bg-status-danger-light p-3 text-xs text-status-danger sm:text-sm"
    >
      <AlertCircle size={18} className="mt-0.5 shrink-0" />
      <span className={`min-w-0 ${WRAP}`}>{error}</span>
    </div>
  ) : null;

  const formActions = (
    <div className="flex flex-col-reverse gap-2 border-t border-line-default pt-4 sm:flex-row sm:justify-end sm:gap-3 sm:pt-5">
      <button
        type="button"
        onClick={requestCancelEditing}
        disabled={saving}
        className="w-full rounded-xl border border-line-default bg-white px-5 py-2.5 text-sm font-semibold text-content-secondary hover:bg-surface-page disabled:opacity-50 sm:w-auto"
      >
        Cancel
      </button>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60 sm:w-auto"
      >
        {saving ? (
          <>
            <Loader2 size={17} className="animate-spin" />
            Saving...
          </>
        ) : (
          <>
            <Save size={17} />
            Save changes
          </>
        )}
      </button>
    </div>
  );

  // ------------------------------------------
  // RENDER
  // ------------------------------------------

  return (
    <main className="min-h-screen overflow-x-clip bg-surface-page pb-12 text-[13px]">
      {/* POPUPS */}
      {toast && <Toast toast={toast} onClose={() => setToast(null)} />}

      {confirmDialog && (
        <ConfirmDialog dialog={confirmDialog} onClose={closeConfirmDialog} />
      )}

      {/* PAGE HEADER */}
      <section className="relative overflow-hidden bg-gradient-to-r from-brand-dark to-brand-primary px-4 pb-12 pt-5 text-white sm:px-6 sm:pb-14 sm:pt-6">
        <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-brand-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-36 left-1/3 h-72 w-72 rounded-full bg-brand-orange/15 blur-3xl" />

        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold sm:text-xl">My profile</h1>

            <p className="mt-1 max-w-xl text-xs text-brand-light sm:text-sm">
              A complete profile helps employers trust you and helps you find
              the right work faster.
            </p>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-sm"
          >
            <ArrowLeft size={16} />
            Back to home
          </Link>
        </div>
      </section>

      <div className="relative mx-auto -mt-6 w-full min-w-0 max-w-6xl px-4 sm:-mt-7 sm:px-6">
        {/* IDENTITY CARD */}
       <section className="rounded-2xl border border-line-default bg-white p-3 shadow-ui-card sm:p-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
            className="hidden"
          />

        <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-3 sm:items-start sm:gap-x-5 sm:gap-y-0">
  {/* Profile photo with completion ring */}
  <div className="flex flex-col items-center sm:row-span-2">
    <div
      className="relative mb-2 h-24 w-24 shrink-0 sm:h-28 sm:w-28"
      aria-label={`Profile completion ${completion}%`}
    >
      <svg
        viewBox="0 0 112 112"
        className="absolute inset-0 h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="56"
          cy="56"
          r="51"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="5"
        />
        <circle
          cx="56"
          cy="56"
          r="51"
          fill="none"
          stroke={completion === 100 ? "#10b981" : "#f97316"}
          strokeWidth="5"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={`${completion} 100`}
          className="transition-all duration-700"
        />
      </svg>

      <div className="absolute inset-[7px] overflow-hidden rounded-full bg-brand-light sm:inset-[9px]">
        {displayedImage ? (
          <button
            type="button"
            onClick={() => setPhotoViewerOpen(true)}
            aria-label="View profile photo"
            className="h-full w-full cursor-zoom-in"
          >
            <img
              src={displayedImage}
              alt="Your profile"
              className="h-full w-full object-cover"
            />
          </button>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-brand-primary text-2xl font-semibold text-white sm:text-3xl">
            {initial}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={saving}
        aria-label="Change profile picture"
        className="absolute -right-1 -top-1 rounded-full border-2 border-white bg-brand-dark p-1.5 text-white shadow transition hover:bg-brand-hover disabled:opacity-50 sm:right-0 sm:top-0 sm:p-2"
      >
        <Camera size={14} />
      </button>

      <span
        className={`absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full border-2 border-white px-2 py-0.5 text-[10px] font-semibold text-white shadow sm:text-[11px] ${
          completion === 100 ? "bg-status-success" : "bg-employer-primary"
        }`}
      >
        <NumericValue>{animatedCompletion}</NumericValue>%
      </span>
    </div>

    {/* Hidden on mobile to save space; the camera button is self-explanatory */}
    <p className="mt-2 hidden w-36 text-center text-[10px] font-medium text-content-muted sm:block">
      JPG, PNG or WEBP, up to 5 MB.
    </p>
  </div>

  {/* Name, company and badges */}
  <div className="min-w-0 text-left">
    <div className="flex items-center gap-1">
      <h2
        className={`min-w-0 text-base font-semibold tracking-tight text-content-primary sm:text-xl ${WRAP}`}
      >
        {profile.full_name || "OneDayWork user"}
      </h2>

      <button
        type="button"
        onClick={() => openSection("personal", "name")}
        aria-label="Edit name and personal details"
        className="shrink-0 rounded-full p-1.5 text-content-muted transition hover:bg-brand-light hover:text-brand-primary"
      >
        <Pencil size={15} />
      </button>
    </div>

    <p className={`mt-0.5 text-xs text-content-secondary sm:text-sm ${WRAP}`}>
      {profile.business_name || "Add your company name"}
    </p>

    <div className="mt-2 flex flex-wrap gap-1.5">
      <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-1 text-[11px] font-semibold text-brand-hover sm:gap-1.5 sm:px-3 sm:text-xs">
        <ShieldCheck size={13} />
        {profile.is_admin ? (
          "Administrator account"
        ) : (
          <>
            <span className="sm:hidden">Verified</span>
            <span className="hidden sm:inline">
              Verified OneDayWork account
            </span>
          </>
        )}
      </span>

      {/* <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-content-secondary sm:gap-1.5 sm:px-3 sm:text-xs">
        <Sparkles size={13} className="text-employer-primary" />
        {strengthLabel}
      </span> */}
    </div>
  </div>

  {/* Quick facts: compact 2-column grid on mobile, full width below the photo row */}
  <dl className="col-span-2 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-line-default pt-3 text-left text-xs sm:col-span-1 sm:col-start-2 sm:mt-3 sm:gap-x-4">
    <div className="col-span-2 flex min-w-0 items-center gap-2 text-content-secondary sm:col-span-1">
      <Mail size={15} className="shrink-0 text-content-muted" />
      <dt className="sr-only">Email</dt>
      <dd className="min-w-0 break-all">{accountEmail}</dd>
    </div>

    <div className="flex min-w-0 items-center gap-2 text-content-secondary">
      <Phone size={15} className="shrink-0 text-content-muted" />
      <dt className="sr-only">Mobile number</dt>
      <dd className="min-w-0 truncate">
        {profile.mobile_number || "Mobile not added"}
      </dd>
    </div>

    <div className="flex min-w-0 items-center gap-2 text-content-secondary">
      <BriefcaseBusiness size={15} className="shrink-0 text-content-muted" />
      <dt className="sr-only">Work experience</dt>
      <dd className="min-w-0 truncate">
        {formatExperience(profile.experience_years)}
      </dd>
    </div>

    <div className="order-last col-span-2 flex min-w-0 items-center gap-2 text-content-secondary sm:order-none sm:col-span-1">
      <MapPin size={15} className="shrink-0 text-content-muted" />
      <dt className="sr-only">Address</dt>
      <dd className="min-w-0 truncate">
        {profile.address || "Address not added"}
      </dd>
    </div>
  </dl>
</div>

          {/* pending photo bar */}
          {hasPendingPhoto && (
            <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-brand-primary/20 bg-brand-light p-3 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:text-sm">
              <span className="flex items-start gap-2 font-semibold text-brand-dark">
                <Camera size={17} className="mt-0.5 shrink-0" />
                New photo selected. Save it to update your profile.
              </span>

              <span className="flex w-full gap-2 sm:w-auto">
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={saving}
                  className="flex-1 rounded-lg border border-brand-primary/20 bg-white px-3.5 py-2 font-semibold text-content-secondary hover:bg-surface-page disabled:opacity-50 sm:flex-none"
                >
                  Discard
                </button>

                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-primary px-3.5 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-60 sm:flex-none"
                >
                  {saving ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Save size={15} />
                  )}
                  Save photo
                </button>
              </span>
            </div>
          )}
        </section>

        {/* COMPLETE YOUR PROFILE */}
        {suggestions.length > 0 && (
          <section
            aria-label="Complete your profile"
            className="mt-4 rounded-2xl border border-employer-primary/20 bg-employer-light p-3.5 sm:p-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-employer-primary text-white">
                <Sparkles size={17} />
              </span>

              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-content-primary">
                  Complete your profile
                </h2>

                <p className="mt-0.5 text-xs text-content-secondary">
                  Tap a detail below to add it and reach 100%.
                </p>

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {suggestions.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        if (item.section) openSection(item.section, item.key);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-employer-primary/40 bg-white px-3 py-1.5 text-xs font-semibold text-employer-primary transition hover:bg-employer-light"
                    >
                      <Plus size={13} />
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {error && !isEditing && <div className="mt-4">{errorBox}</div>}

        {/* STICKY PROFILE STEPPER: 4 equal columns, no sideways scrolling */}
        <nav
          aria-label="Profile completion steps"
          className="sticky top-14 z-40 mt-3 rounded-xl border border-line-default bg-white/95 px-2 py-2 shadow-ui-card backdrop-blur sm:top-16 sm:px-3"
        >
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 text-[10px] font-medium text-content-muted">
            <span>
              Step {currentStepIndex + 1} of {NAV_SECTIONS.length}
              <span className="ml-2 font-semibold text-brand-dark">
                {NAV_SECTIONS[currentStepIndex]?.label}
              </span>
            </span>
            <span>
              {completedStepCount}/{NAV_SECTIONS.length} done
            </span>
          </div>

          <div className="grid grid-cols-4 items-end">
            {NAV_SECTIONS.map((section, index) => {
              const isActive = activeSection === section.id;
              const done = completedProfileSteps[index];

              return (
                <div
                  key={section.id}
                  className="relative flex min-w-0 items-end justify-center"
                >
                  {index < NAV_SECTIONS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-[18px] left-1/2 z-0 h-[2px] w-full transition-colors duration-300 sm:bottom-5 ${
                        done ? "bg-employer-primary" : "bg-surface-muted"
                      }`}
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => scrollToProfileSection(section.id)}
                    aria-current={isActive ? "step" : undefined}
                    aria-label={`Step ${index + 1}: ${section.label}${
                      done ? ", completed" : ""
                    }`}
                    className="group relative z-10 flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg px-0.5 pb-0.5 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
                  >
                    <span
                      className={`flex max-w-full items-center justify-center rounded-md px-1.5 py-0.5 text-center text-[10px] font-semibold leading-3 transition sm:text-[11px] ${
                        isActive
                          ? "bg-brand-primary text-white"
                          : done
                            ? "text-employer-dark"
                            : "text-content-secondary group-hover:text-brand-hover"
                      }`}
                    >
                      <span className="sm:hidden">{section.shortLabel}</span>
                      <span className="hidden sm:inline">{section.label}</span>
                    </span>

                    <span
                      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 shadow-ui-card transition sm:h-9 sm:w-9 ${
                        isActive
                          ? "border-brand-primary bg-brand-primary text-white ring-4 ring-brand-light"
                          : done
                            ? "border-employer-primary bg-employer-primary text-white"
                            : "border-line-strong bg-white text-content-muted group-hover:border-brand-primary group-hover:text-brand-primary"
                      }`}
                    >
                      {section.icon}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </nav>

        {/* PROFILE SECTIONS */}
        <div className="mt-4 grid min-w-0 gap-4">
          <div className="min-w-0 space-y-4">
            {/* PERSONAL */}
            <SectionCard
              id="personal"
              title="Personal details"
              description="Who you are, as employers will see it."
              icon={<UserRound size={19} />}
              editing={editingSection === "personal"}
              disabled={saving}
              onEdit={() => openSection("personal")}
            >
              {editingSection === "personal" ? (
                <form
                  onSubmit={handleSave}
                  onBlur={handleFieldBlur}
                  noValidate
                  className="space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block sm:col-span-2">
                      <FieldLabel
                        hint={`${form.full_name.length}/${PROFILE_LIMITS.nameMax}`}
                      >
                        Full name
                      </FieldLabel>

                      <input
                        data-profile-field="name"
                        type="text"
                        value={form.full_name}
                        onChange={(event) =>
                          handleTextFieldChange("name", event.target.value)
                        }
                        maxLength={PROFILE_LIMITS.nameMax}
                        required
                        aria-required="true"
                        disabled={saving}
                        placeholder="Enter your full name"
                        aria-invalid={Boolean(shown.name)}
                        aria-describedby={
                          shown.name ? "profile-name-error" : undefined
                        }
                        className={inputClass(shown.name)}
                      />

                      <FieldError
                        id="profile-name-error"
                        message={shown.name}
                      />
                    </label>

                    <div>
                      <FieldLabel>Gender</FieldLabel>

                      <div
                        role="group"
                        aria-label="Gender"
                        className="grid grid-cols-3 gap-2"
                      >
                        {(
                          [
                            { value: "MALE", label: "Male" },
                            { value: "FEMALE", label: "Female" },
                            { value: "OTHER", label: "Other" },
                          ] as { value: Gender; label: string }[]
                        ).map((option, index) => (
                          <button
                            key={option.value}
                            type="button"
                            data-profile-field={
                              index === 0 ? "gender" : undefined
                            }
                            aria-pressed={form.gender === option.value}
                            disabled={saving}
                            onClick={() =>
                              setForm((previous) => ({
                                ...previous,
                                gender:
                                  previous.gender === option.value
                                    ? ""
                                    : option.value,
                              }))
                            }
                            className={`rounded-xl border px-2 py-3 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary disabled:opacity-50 ${
                              form.gender === option.value
                                ? "border-brand-primary bg-brand-primary text-white shadow-ui-card"
                                : "border-line-default bg-white text-content-secondary hover:border-brand-primary/40 hover:bg-brand-light"
                            }`}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>

                      <FieldError message={shown.gender} />
                    </div>

                    <label className="block">
                      <FieldLabel hint="Age 18 to 80">Date of birth</FieldLabel>

                      <input
                        data-profile-field="dob"
                        type="date"
                        min={earliestDob}
                        max={latestDob}
                        value={form.date_of_birth || ""}
                        onChange={(event) =>
                          setForm((previous) => ({
                            ...previous,
                            date_of_birth: event.target.value || null,
                          }))
                        }
                        disabled={saving}
                        aria-invalid={Boolean(shown.dob)}
                        aria-describedby={
                          shown.dob ? "profile-dob-error" : undefined
                        }
                        className={inputClass(shown.dob)}
                      />

                      <FieldError id="profile-dob-error" message={shown.dob} />
                    </label>
                  </div>

                  {errorBox}
                  {formActions}
                </form>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <InfoTile
                    icon={<UserRound size={19} />}
                    label="Full name"
                    value={profile.full_name || "Not added"}
                    empty={!profile.full_name}
                    onAdd={() => openSection("personal", "name")}
                  />

                  <InfoTile
                    icon={<UserRound size={19} />}
                    label="Gender"
                    value={formatGender(profile.gender)}
                    empty={!profile.gender}
                    onAdd={() => openSection("personal", "gender")}
                  />

                  <InfoTile
                    icon={<CalendarDays size={19} />}
                    label="Date of birth"
                    value={formatDate(profile.date_of_birth)}
                    empty={!profile.date_of_birth}
                    onAdd={() => openSection("personal", "dob")}
                  />

                  <InfoTile
                    icon={<ShieldCheck size={19} />}
                    label="Account type"
                    value={profile.is_admin ? "Administrator" : "User account"}
                  />
                </div>
              )}
            </SectionCard>

            {/* CONTACT */}
            <SectionCard
              id="contact"
              title="Contact & address"
              description="How people reach you and where you are based."
              icon={<MapPin size={19} />}
              editing={editingSection === "contact"}
              disabled={saving}
              onEdit={() => openSection("contact")}
            >
              {editingSection === "contact" ? (
                <form
                  onSubmit={handleSave}
                  onBlur={handleFieldBlur}
                  noValidate
                  className="space-y-4"
                >
                  <label className="block">
                    <FieldLabel
                      hint={`${form.address.length}/${PROFILE_LIMITS.addressMax}`}
                    >
                      Address
                    </FieldLabel>

                    <textarea
                      data-profile-field="address"
                      autoComplete="street-address"
                      maxLength={PROFILE_LIMITS.addressMax}
                      rows={3}
                      value={form.address}
                      onChange={(event) =>
                        handleTextFieldChange("address", event.target.value)
                      }
                      disabled={saving}
                      placeholder="House no., street, village or city, state"
                      aria-invalid={Boolean(shown.address)}
                      aria-describedby={
                        shown.address ? "profile-address-error" : undefined
                      }
                      className={inputClass(shown.address)}
                    />

                    <FieldError
                      id="profile-address-error"
                      message={shown.address}
                    />
                  </label>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block min-w-0">
                      <FieldLabel>Email address</FieldLabel>

                      <input
                        value={accountEmail}
                        readOnly
                        className="w-full cursor-not-allowed rounded-lg border border-line-default bg-surface-muted px-3 py-2.5 text-base text-content-muted outline-none sm:text-[13px]"
                      />
                    </label>

                    <label className="block min-w-0">
                      <FieldLabel>Mobile number</FieldLabel>

                      <input
                        value={profile.mobile_number || "Not added"}
                        readOnly
                        className="w-full cursor-not-allowed rounded-lg border border-line-default bg-surface-muted px-3 py-2.5 text-base text-content-muted outline-none sm:text-[13px]"
                      />
                    </label>

                    <p className="text-xs text-content-muted sm:col-span-2">
                      Your email and mobile number cannot be changed here.
                    </p>
                  </div>

                  {errorBox}
                  {formActions}
                </form>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <InfoTile
                    icon={<Mail size={19} />}
                    label="Email"
                    value={accountEmail}
                    breakAll
                  />

                  <InfoTile
                    icon={<Phone size={19} />}
                    label="Mobile number"
                    value={profile.mobile_number || "Not added"}
                    empty={!profile.mobile_number}
                  />

                  <div className="sm:col-span-2">
                    <InfoTile
                      icon={<MapPin size={19} />}
                      label="Address"
                      value={profile.address || "Not added"}
                      empty={!profile.address}
                      onAdd={() => openSection("contact", "address")}
                    />
                  </div>
                </div>
              )}
            </SectionCard>

            {/* WORK */}
            <SectionCard
              id="work"
              title="Work details"
              description="Your experience and the business you work with."
              icon={<BriefcaseBusiness size={19} />}
              editing={editingSection === "work"}
              disabled={saving}
              onEdit={() => openSection("work")}
            >
              {editingSection === "work" ? (
                <form
                  onSubmit={handleSave}
                  onBlur={handleFieldBlur}
                  noValidate
                  className="space-y-4"
                >
                  <div>
                    <FieldLabel hint={`0 to ${PROFILE_LIMITS.maxExperience}`}>
                      Work experience (years)
                    </FieldLabel>

                    <div className="mb-3 flex flex-wrap gap-2">
                      {EXPERIENCE_SHORTCUTS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={form.experience_years === option.value}
                          disabled={saving}
                          onClick={() => {
                            setTouched((previous) => ({
                              ...previous,
                              experience: true,
                            }));
                            handleTextFieldChange("experience", option.value);
                          }}
                          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 sm:text-sm ${
                            form.experience_years === option.value
                              ? "border-brand-primary bg-brand-primary text-white"
                              : "border-line-default bg-white text-content-secondary hover:border-brand-primary/40 hover:bg-brand-light"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>

                    <input
                      data-profile-field="experience"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={2}
                      value={form.experience_years}
                      onChange={(event) =>
                        handleTextFieldChange("experience", event.target.value)
                      }
                      disabled={saving}
                      placeholder="Or type the number of years"
                      aria-invalid={Boolean(shown.experience)}
                      aria-describedby={
                        shown.experience
                          ? "profile-experience-error"
                          : undefined
                      }
                      className={inputClass(shown.experience)}
                    />

                    <FieldError
                      id="profile-experience-error"
                      message={shown.experience}
                    />

                    <span className="mt-1.5 block text-xs text-content-muted">
                      Choose Fresher or enter 0 if you have no previous work
                      experience.
                    </span>
                  </div>

                  <label className="block">
                    <FieldLabel hint="Optional">Company name</FieldLabel>

                    <input
                      data-profile-field="business"
                      type="text"
                      autoComplete="organization"
                      maxLength={PROFILE_LIMITS.businessMax}
                      value={form.business_name}
                      onChange={(event) =>
                        handleTextFieldChange("business", event.target.value)
                      }
                      disabled={saving}
                      placeholder="Enter your company name"
                      aria-invalid={Boolean(shown.business)}
                      aria-describedby={
                        shown.business ? "profile-business-error" : undefined
                      }
                      className={inputClass(shown.business)}
                    />

                    <FieldError
                      id="profile-business-error"
                      message={shown.business}
                    />
                  </label>

                  {errorBox}
                  {formActions}
                </form>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <InfoTile
                    icon={<BriefcaseBusiness size={19} />}
                    label="Work experience"
                    value={formatExperience(profile.experience_years)}
                    empty={
                      profile.experience_years === null ||
                      profile.experience_years === undefined
                    }
                    onAdd={() => openSection("work", "experience")}
                  />

                  <InfoTile
                    icon={<Building2 size={19} />}
                    label="Company name"
                    value={profile.business_name || "Not added"}
                    empty={!profile.business_name}
                    onAdd={() => openSection("work", "business")}
                  />
                </div>
              )}
            </SectionCard>

            {/* RESUME */}
            <SectionCard
              id="resume"
              title="Resume"
              description="Upload a PDF or Word document to support your applications."
              icon={<FileText size={19} />}
              editing={false}
            >
              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={handleResumeChange}
                disabled={uploadingResume}
                className="sr-only"
                aria-label="Upload resume"
              />

              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!uploadingResume) setDraggingResume(true);
                }}
                onDragLeave={() => setDraggingResume(false)}
                onDrop={(event) => void handleResumeDrop(event)}
                className={`rounded-2xl border-2 border-dashed p-4 text-center transition sm:p-6 ${
                  draggingResume
                    ? "border-brand-primary bg-brand-light"
                    : "border-line-strong bg-surface-page"
                }`}
              >
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-brand-primary shadow-ui-card">
                  {uploadingResume ? (
                    <Loader2 size={22} className="animate-spin" />
                  ) : profile.resume ? (
                    <CheckCircle2 size={22} className="text-status-success" />
                  ) : (
                    <Upload size={22} />
                  )}
                </span>

                <p className="mt-3 text-sm font-semibold text-brand-dark">
                  {uploadingResume
                    ? "Uploading your resume..."
                    : profile.resume
                      ? "Your resume is uploaded"
                      : draggingResume
                        ? "Drop your resume here"
                        : "Drag and drop your resume here"}
                </p>

                <p className="mt-1 text-xs text-content-muted">
                  {profile.resume
                    ? "Contractors can review it with your applications."
                    : "or choose a file from your device"}
                </p>

                <p className="mt-1 text-xs text-status-danger">
                  PDF, DOC, or DOCX format only (up to 5 MB).
                </p>

                <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
                  {profile.resume && (
                    <a
                      href={profile.resume}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line-default bg-white px-4 py-2.5 text-sm font-semibold text-brand-hover hover:bg-brand-light sm:w-auto"
                    >
                      <FileText size={16} />
                      View resume
                    </a>
                  )}

                  <button
                    type="button"
                    id="resume-upload-button"
                    onClick={() => resumeInputRef.current?.click()}
                    data-first-use-guide="action:upload-resume"
                    data-first-use-title="Upload your resume"
                    data-first-use-description="Add or replace your resume so contractors can review your work experience."
                    disabled={uploadingResume}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-50 sm:w-auto"
                  >
                    <Upload size={16} />
                    {profile.resume ? "Replace resume" : "Upload resume"}
                  </button>
                </div>
              </div>
            </SectionCard>
            <AdditionalProfileSections
              profile={profile}
              disabled={saving || uploadingResume || isEditing || dirty}
              onProfile={(updated) => { setProfile(updated); setForm(createForm(updated)); }}
            />
          </div>
        </div>
      </div>

      {photoViewerOpen && displayedImage && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-brand-dark/85 p-4 sm:p-8"
          onClick={() => setPhotoViewerOpen(false)}
          role="presentation"
        >
          <div
            aria-label="Profile photo preview"
            aria-modal="true"
            className="relative flex max-h-full max-w-full items-center justify-center"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <button
              type="button"
              onClick={() => setPhotoViewerOpen(false)}
              aria-label="Close profile photo"
              className="absolute -right-3 -top-3 z-10 rounded-full bg-white p-2 text-brand-dark shadow-lg transition hover:scale-105 hover:bg-employer-light hover:text-employer-dark sm:-right-4 sm:-top-4"
            >
              <X size={22} />
            </button>
            <img
              src={displayedImage}
              alt="Profile photo enlarged"
              className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </main>
  );
}