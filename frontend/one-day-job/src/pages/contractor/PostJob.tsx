import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent as ReactFocusEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

import { Link, useNavigate } from "react-router";
import axios from "axios";

import {
  AlertCircle,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Check,
  Clock3,
  FileText,
  IndianRupee,
  Info,
  ListChecks,
  Loader2,
  MapPin,
  RefreshCw,
  Send,
  Star,
  Users,
  Zap,
} from "lucide-react";

import jobsService, {
  type DropdownOption,
  type GenderPreference,
  type JobDuration,
  type JobStatus,
  type PincodeLookupOption,
  type SalaryType,
  type CreateJobPayload,
} from "../../services/jobService";
import profileService from "../../services/profileService";
import subscriptionService, { type PostingEligibility, type SubscriptionPackage } from "../../services/subscriptionService";
import { useToast } from "../../components/common/ToastProvider";
import NumericValue from "../../components/common/NumericValue";
import {
  ADDRESS_PATTERN,
  LABEL_PATTERN,
  PINCODE_REGEX,
  WORKING_DAYS_PATTERN,
  addDays,
  blockNonIntegerKeys,
  formatNumber,
  isValidDateString,
  normalizeMultiline,
  normalizeSpaces,
  stripUnsafeText,
  toLocalDateString,
  validateText,
  validateWholeNumber,
} from "../../utils/validation";

// ==========================================
// TYPES
// ==========================================

type ListingType = "NORMAL" | "FEATURED" | "URGENT";

interface JobForm {
  job_title: string;
  job_category: string;
  /** typed by the user when "Other" is chosen as the category */
  custom_category: string;
  job_subcategory: string;
  /** typed by the user when "Other" is chosen as the subcategory */
  custom_subcategory: string;
  employment_type: string;
  experience_level: string;

  job_duration: JobDuration;

  job_description: string;
  responsibilities: string;
  requirements: string;
  company_name: string;
  company_address: string;

  salary_type: SalaryType | "";
  daily_wage: string;
  hourly_wage: string;
  minimum_salary: string;
  maximum_salary: string;

  number_of_vacancies: string;

  address: string;
  state: string;
  district: string;
  /** id of the selected village (the pincode lookup record id) */
  location: string;
  pincode: string;
  manual_location: boolean;
  manual_district: string;
  manual_state: string;
  job_latitude: string;
  job_longitude: string;

  working_days: string;
  start_time: string;
  end_time: string;

  job_start_date: string;
  job_end_date: string;
  application_deadline: string;

  gender_preference: GenderPreference;
  minimum_age: string;
  maximum_age: string;

  food_provided: boolean;
  accommodation_provided: boolean;
  transport_provided: boolean;
  other_benefits: string;
  resume_required: boolean;
  external_apply: boolean;
  external_apply_url: string;

  /** Normal, Featured or Urgent (Featured / Urgent use plan credits) */
  listing_type: ListingType;
}

type FormField = keyof JobForm;

type FormErrors = Partial<Record<FormField, string>>;

interface StepConfig {
  id: string;
  label: string;
  optional?: boolean;
}

/** Everything we keep so the page can be restored exactly as the user left it. */
interface JobDraft {
  form: JobForm;
  subcategories: DropdownOption[];
  villageOptions: PincodeLookupOption[];
  savedAt: number;
  paymentUnitVersion?: number;
}

/** Credits left on the user's active job-posting plan. */
interface PlanCredits {
  planName: string;
  expiryDate: string;
  featuredLeft: number;
  featuredTotal: number;
  urgentLeft: number;
  urgentTotal: number;
}

interface ListingInfo {
  /** true once the plan has been loaded successfully */
  ready: boolean;
  featured: number;
  urgent: number;
}

// ==========================================
// STEPPER CONFIG
// ==========================================

function getStickyTopPx(): number {
  return window.innerWidth >= 640 ? 65 : 57;
}

const STEPS: readonly StepConfig[] = [
  { id: "step-basic", label: "Basic Details" },
  { id: "step-company", label: "Company", optional: true },
  { id: "step-salary", label: "Salary" },
  { id: "step-location", label: "Location" },
  { id: "step-schedule", label: "Schedule" },
  { id: "step-benefits", label: "Benefits", optional: true },
  { id: "step-application", label: "Application", optional: true },
  { id: "step-type", label: "Listing Type", optional: true },
];

/** Which form fields belong to which stepper section. */
const STEP_FIELDS: Record<string, FormField[]> = {
  "step-basic": [
    "job_title",
    "job_duration",
    "job_category",
    "custom_category",
    "job_subcategory",
    "custom_subcategory",
    "employment_type",
    "experience_level",
    "number_of_vacancies",
    "job_description",
    "responsibilities",
    "requirements",
  ],
  "step-company": ["company_name", "company_address"],
  "step-salary": [
    "salary_type",
    "daily_wage",
    "hourly_wage",
    "minimum_salary",
    "maximum_salary",
    "gender_preference",
    "minimum_age",
    "maximum_age",
  ],
  "step-location": ["pincode", "state", "district", "location", "manual_district", "manual_state", "address", "job_latitude", "job_longitude"],
  "step-schedule": [
    "working_days",
    "start_time",
    "end_time",
    "job_start_date",
    "job_end_date",
    "application_deadline",
  ],
  "step-benefits": ["other_benefits"],
  "step-application": ["external_apply_url"],
  "step-type": ["listing_type"],
};

/** Order used to find (and scroll to) the first invalid field. */
const FIELD_ORDER: FormField[] = STEPS.flatMap(
  (step) => STEP_FIELDS[step.id] ?? [],
);

/** Single-line text fields cleaned up (extra spaces removed) when the user leaves them. */
const SINGLE_LINE_FIELDS: FormField[] = [
  "job_title",
  "custom_category",
  "custom_subcategory",
  "company_name",
  "working_days",
];

/** Multi-line text fields trimmed when the user leaves them. */
const MULTI_LINE_FIELDS: FormField[] = [
  "job_description",
  "responsibilities",
  "requirements",
  "other_benefits",
  "company_address",
  "address",
];

/** One-tap choices for the working days field. */
const WORKING_DAY_SHORTCUTS = [
  "Monday to Saturday",
  "Monday to Friday",
  "Every day",
  "Weekends",
];

// ==========================================
// LISTING TYPES (Normal / Featured / Urgent)
// ==========================================

const LISTING_TYPES: ListingType[] = ["NORMAL", "FEATURED", "URGENT"];

const LISTING_LABELS: Record<ListingType, string> = {
  NORMAL: "Normal listing",
  FEATURED: "Featured listing",
  URGENT: "Urgent listing",
};

const LISTING_STYLES: Record<ListingType, { active: string; icon: string }> = {
  NORMAL: {
    active: "border-orange-600 bg-orange-50 ring-2 ring-orange-50",
    icon: "bg-orange-50 text-orange-600",
  },
  FEATURED: {
    active: "border-status-warning bg-status-warning-light ring-2 ring-status-warning-light",
    icon: "bg-status-warning-light text-status-warning",
  },
  URGENT: {
    active: "border-orange-600 bg-orange-50 ring-2 ring-orange-50",
    icon: "bg-orange-50 text-orange-600",
  },
};

// ==========================================
// "OTHER" CATEGORY / SUBCATEGORY
// ==========================================

/**
 * Value of the "Other (not in list)" option of the category and subcategory lists.
 * When it is chosen, the typed name is sent to the backend suggest APIs
 * (/common/job-category/suggest/ and /common/job-subcategory/suggest/),
 * which create (or reuse) a real category / subcategory record.
 */
const OTHER_VALUE = "other";

const CUSTOM_LABEL_MIN = 2;
const CUSTOM_LABEL_MAX = 60;

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Category / subcategory typed by the user. Returns an error message or "". */
function validateCustomLabel(value: string, label: string): string {
  return validateText(value, {
    label,
    required: true,
    min: CUSTOM_LABEL_MIN,
    max: CUSTOM_LABEL_MAX,
    letter: true,
    noContact: true,
    pattern: LABEL_PATTERN,
    patternMessage: `${label} can contain only letters, numbers, spaces and & . ' ( ) -`,
  });
}

/**
 * Client-side text patterns.
 * Preserve the actual text the user types, including invalid characters,
 * so a useful red error can be shown instead of silently removing them.
 * Valid technical titles include C++, C#, UI/UX and .NET.
 */
const JOB_TITLE_PATTERN = /^[\p{L}\p{M}\p{N}\s&.,'()/#:+-]+$/u;

const TEXT_PATTERNS: Partial<Record<FormField, RegExp>> = {
  job_title: JOB_TITLE_PATTERN,
  custom_category: LABEL_PATTERN,
  custom_subcategory: LABEL_PATTERN,
  company_name: LABEL_PATTERN,
  working_days: WORKING_DAYS_PATTERN,
  address: ADDRESS_PATTERN,
  company_address: ADDRESS_PATTERN,
};

const TEXT_ERROR_MESSAGES: Partial<Record<FormField, string>> = {
  job_title:
    "Use letters, numbers, spaces or normal title punctuation (such as +, #, /, &, . and -).",
  custom_category:
    "Category can contain only letters, numbers, spaces and & . ' ( ) -",
  custom_subcategory:
    "Subcategory can contain only letters, numbers, spaces and & . ' ( ) -",
  company_name: "Company name contains unsupported characters.",
  working_days: "Use day names, spaces, commas, & or hyphens only.",
  address: "Address contains unsupported characters.",
  company_address: "Company address contains unsupported characters.",
};

/** Characters excluded by the existing shared sanitiser in long descriptions. */
const FREE_TEXT_FIELDS: FormField[] = [
  "job_description",
  "responsibilities",
  "requirements",
  "other_benefits",
];

function immediateTextError(field: FormField, value: string): string {
  if (!value) return "";
  const pattern = TEXT_PATTERNS[field];
  if (pattern && !pattern.test(value)) {
    return TEXT_ERROR_MESSAGES[field] || "Unsupported characters.";
  }
  if (FREE_TEXT_FIELDS.includes(field) && stripUnsafeText(value) !== value) {
    return "Please remove unsupported code-like characters such as <, >, {, } or `.";
  }
  return "";
}

// ==========================================
// VALIDATION LIMITS
// ==========================================

const LIMITS = {
  titleMin: 3,
  titleMax: 100,
  descriptionMin: 20,
  descriptionMax: 5000,
  detailsMin: 10,
  detailsMax: 2000,
  otherBenefitsMax: 1000,
  companyNameMin: 2,
  companyNameMax: 150,
  companyAddressMin: 5,
  companyAddressMax: 1000,
  addressMin: 5,
  addressMax: 500,
  workingDaysMax: 100,
  vacanciesMin: 1,
  vacanciesMax: 500,
  ageMin: 18,
  ageMax: 65,
  minWorkMinutes: 60,
  maxWorkMinutes: 16 * 60,
  maxDaysAhead: 365,
  maxJobSpanDays: 365,
} as const;

/** Realistic salary bounds in rupees for each salary type. */
const SALARY_LIMITS: Record<string, { min: number; max: number }> = {
  HOURLY: { min: 0.01, max: 99999999.99 },
  DAILY: { min: 100, max: 50_000 },
  MONTHLY: { min: 3_000, max: 1_000_000 },
  YEARLY: { min: 36_000, max: 10_000_000 },
  NEGOTIABLE: { min: 3_000, max: 1_000_000 },
};

const PAYMENT_UNITS: { value: SalaryType; label: string; description: string; example: string }[] = [
  { value: "HOURLY", label: "Hourly", description: "Pay for each hour worked", example: "₹150 / hour" },
  { value: "DAILY", label: "Daily", description: "Pay for each day worked", example: "₹800 / day" },
  { value: "MONTHLY", label: "Monthly", description: "Monthly salary range", example: "₹15,000–25,000 / month" },
  { value: "YEARLY", label: "Yearly", description: "Annual salary range", example: "₹3–5 lakh / year" },
  { value: "NEGOTIABLE", label: "Negotiable", description: "Discuss pay within a range", example: "Agreed with candidate" },
];

function isPaymentUnit(value: unknown): value is SalaryType {
  return PAYMENT_UNITS.some((unit) => unit.value === value);
}

const DURATIONS = ["ONE_DAY", "SHORT_TERM", "PART_TIME", "FULL_TIME"];
const GENDER_OPTIONS = ["ANY", "MALE", "FEMALE"];

const DURATION_LABELS: Record<string, string> = {
  ONE_DAY: "One day",
  SHORT_TERM: "Short term",
  PART_TIME: "Part time",
  FULL_TIME: "Full time",
};

// ==========================================
// CONSTANTS & HELPERS
// ==========================================

const inputBase =
  "min-h-10 w-full min-w-0 rounded-ui-input border px-3 py-2 text-base sm:text-body text-content-primary outline-none transition placeholder:text-content-muted focus:bg-white focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60";

const inputOk =
  "border-line-strong bg-white focus:border-orange-600 focus:ring-orange-50";

const inputBad =
  "border-status-danger bg-status-danger-light/40 focus:border-status-danger focus:ring-status-danger-light";

/** Input classes; turns red when the field has a visible error. */
function inputClass(error?: string): string {
  return `${inputBase} ${error ? inputBad : inputOk}`;
}

function getTomorrow(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);

  return toLocalDateString(date);
}

function formatShortDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function createInitialForm(): JobForm {
  const tomorrow = getTomorrow();

  return {
    job_title: "",
    job_category: "",
    custom_category: "",
    job_subcategory: "",
    custom_subcategory: "",
    employment_type: "",
    experience_level: "",

    job_duration: "ONE_DAY",

    job_description: "",
    responsibilities: "",
    requirements: "",
    company_name: "",
    company_address: "",

    salary_type: "",
    daily_wage: "",
    hourly_wage: "",
    minimum_salary: "",
    maximum_salary: "",

    number_of_vacancies: "1",

    address: "",
    state: "",
    district: "",
    location: "",
    pincode: "",
    manual_location: false,
    manual_district: "",
    manual_state: "",
    job_latitude: "",
    job_longitude: "",

    working_days: "",
    start_time: "09:00",
    end_time: "18:00",

    job_start_date: tomorrow,
    job_end_date: tomorrow,
    application_deadline: tomorrow,

    gender_preference: "ANY",
    minimum_age: "18",
    maximum_age: "60",

    food_provided: false,
    accommodation_provided: false,
    transport_provided: false,
    other_benefits: "",
    resume_required: false,
    external_apply: false,
    external_apply_url: "",

    listing_type: "NORMAL",
  };
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);

  return hours * 60 + minutes;
}

// ==========================================
// FORM VALIDATION
// ==========================================

/**
 * Validates the whole form and returns one message per invalid field.
 * An empty object means the form is valid.
 */
function validateJobForm(
  form: JobForm,
  minDate: string,
  subcategoryRequired: boolean,
  categories: DropdownOption[],
  subcategories: DropdownOption[],
  listing: ListingInfo,
): FormErrors {
  const errors: FormErrors = {};

  const set = (field: FormField, message: string): void => {
    if (message) errors[field] = message;
  };

  // ---- Basic details ----

  set(
    "job_title",
    validateText(form.job_title, {
      label: "Job title",
      required: true,
      min: LIMITS.titleMin,
      max: LIMITS.titleMax,
      letter: true,
      noContact: true,
      pattern: JOB_TITLE_PATTERN,
      patternMessage:
        "Use letters, numbers, spaces or normal title punctuation (such as +, #, /, &, . and -).",
    }),
  );

  if (!DURATIONS.includes(form.job_duration)) {
    errors.job_duration = "Please select a valid job duration.";
  }

  const isOtherCategory = form.job_category === OTHER_VALUE;
  const isOtherSubcategory = form.job_subcategory === OTHER_VALUE;

  if (!form.job_category) {
    errors.job_category = "Please select a job category.";
  }

  // Category typed by the user ("Other" chosen).
  if (isOtherCategory) {
    set(
      "custom_category",
      validateCustomLabel(form.custom_category, "Category name") ||
        (categories.some((category) =>
          sameName(category.name, form.custom_category),
        )
          ? "This category already exists. Please select it from the list."
          : ""),
    );
  }

  // Subcategory typed by the user: always when the category is typed too,
  // or when "Other" is chosen in the subcategory list.
  if (isOtherCategory || isOtherSubcategory) {
    set(
      "custom_subcategory",
      validateCustomLabel(form.custom_subcategory, "Subcategory name") ||
        (!isOtherCategory &&
        subcategories.some((subcategory) =>
          sameName(subcategory.name, form.custom_subcategory),
        )
          ? "This subcategory already exists. Please select it from the list."
          : ""),
    );
  } else if (subcategoryRequired && !form.job_subcategory) {
    errors.job_subcategory = "Please select a job subcategory.";
  }

  set(
    "number_of_vacancies",
    validateWholeNumber(form.number_of_vacancies, {
      label: "Vacancies",
      required: true,
      min: LIMITS.vacanciesMin,
      max: LIMITS.vacanciesMax,
    }),
  );

  set(
    "job_description",
    validateText(form.job_description, {
      label: "Job description",
      required: true,
      min: LIMITS.descriptionMin,
      max: LIMITS.descriptionMax,
      letter: true,
    }),
  );

  set(
    "responsibilities",
    validateText(form.responsibilities, {
      label: "Responsibilities",
      min: LIMITS.detailsMin,
      max: LIMITS.detailsMax,
      letter: true,
    }),
  );

  set(
    "requirements",
    validateText(form.requirements, {
      label: "Requirements",
      min: LIMITS.detailsMin,
      max: LIMITS.detailsMax,
      letter: true,
    }),
  );

  // ---- Company (optional) ----

  set(
    "company_name",
    validateText(form.company_name, {
      label: "Company name",
      min: LIMITS.companyNameMin,
      max: LIMITS.companyNameMax,
      letter: true,
      pattern: LABEL_PATTERN,
      patternMessage:
        "Company name can contain only letters, numbers, spaces and & . ' ( ) -",
    }),
  );

  set(
    "company_address",
    validateText(form.company_address, {
      label: "Company address",
      min: LIMITS.companyAddressMin,
      max: LIMITS.companyAddressMax,
      letter: true,
      pattern: ADDRESS_PATTERN,
      patternMessage:
        "Address can contain only letters, numbers, spaces and , . / - # ( ) & '",
    }),
  );

  // ---- Salary and candidate preference ----

  const limits = SALARY_LIMITS[form.salary_type] ?? SALARY_LIMITS.MONTHLY;

  if (!isPaymentUnit(form.salary_type)) {
    errors.salary_type = "Please choose how the worker will be paid.";
  } else if (form.salary_type === "HOURLY") {
    if (!/^\d+(?:\.\d{1,2})?$/.test(form.hourly_wage) || Number(form.hourly_wage) <= 0 || Number(form.hourly_wage) > limits.max) {
      errors.hourly_wage = "Enter a positive hourly wage with up to two decimal places.";
    }
  } else if (form.salary_type === "DAILY") {
    set(
      "daily_wage",
      validateWholeNumber(form.daily_wage, {
        label: "Daily wage",
        required: true,
        min: limits.min,
        max: limits.max,
      }),
    );
  } else {
    set(
      "minimum_salary",
      validateWholeNumber(form.minimum_salary, {
        label: "Minimum salary",
        required: true,
        min: limits.min,
        max: limits.max,
      }),
    );

    set(
      "maximum_salary",
      validateWholeNumber(form.maximum_salary, {
        label: "Maximum salary",
        required: true,
        min: limits.min,
        max: limits.max,
      }),
    );

    if (
      !errors.minimum_salary &&
      !errors.maximum_salary &&
      Number(form.minimum_salary) > Number(form.maximum_salary)
    ) {
      errors.maximum_salary =
        "Maximum salary cannot be less than minimum salary.";
    }
  }

  if (!GENDER_OPTIONS.includes(form.gender_preference)) {
    errors.gender_preference = "Please select a valid gender preference.";
  }

  set(
    "minimum_age",
    validateWholeNumber(form.minimum_age, {
      label: "Minimum age",
      required: true,
      min: LIMITS.ageMin,
      max: LIMITS.ageMax,
    }),
  );

  set(
    "maximum_age",
    validateWholeNumber(form.maximum_age, {
      label: "Maximum age",
      required: true,
      min: LIMITS.ageMin,
      max: LIMITS.ageMax,
    }),
  );

  if (
    !errors.minimum_age &&
    !errors.maximum_age &&
    Number(form.minimum_age) > Number(form.maximum_age)
  ) {
    errors.maximum_age = "Maximum age cannot be less than minimum age.";
  }

  // ---- Location ----

  if (!PINCODE_REGEX.test(form.pincode)) {
    errors.pincode = form.pincode
      ? "Enter a valid 6-digit pincode."
      : "Pincode is required.";
  } else if (form.manual_location) {
    if (form.manual_state.trim().length < 2 || form.manual_state.trim().length > 150) errors.manual_state = "Enter a state name (2–150 characters).";
    if (form.manual_district.trim().length < 2 || form.manual_district.trim().length > 150) errors.manual_district = "Enter a district name (2–150 characters).";
  } else {
    if (!form.location) {
      errors.location = "Please select a village or city from the postal records.";
    } else {
      if (!form.state) errors.state = "State is missing from the selected postal record.";
      if (!form.district) errors.district = "District is missing from the selected postal record.";
    }
  }

  set(
    "address",
    validateText(form.address, {
      label: "Full address",
      required: true,
      min: LIMITS.addressMin,
      max: LIMITS.addressMax,
      letter: true,
      pattern: ADDRESS_PATTERN,
      patternMessage:
        "Address can contain only letters, numbers, spaces and , . / - # ( ) & '",
    }),
  );

  const lat = form.job_latitude.trim();
  const lng = form.job_longitude.trim();
  if (lat || lng) {
    if (!lat || !Number.isFinite(Number(lat)) || Math.abs(Number(lat)) > 90) errors.job_latitude = "Enter a valid latitude between -90 and 90.";
    if (!lng || !Number.isFinite(Number(lng)) || Math.abs(Number(lng)) > 180) errors.job_longitude = "Enter a valid longitude between -180 and 180.";
  }

  // ---- Schedule ----

  set(
    "working_days",
    validateText(form.working_days, {
      label: "Working days",
      max: LIMITS.workingDaysMax,
      letter: true,
      pattern: WORKING_DAYS_PATTERN,
      patternMessage:
        "Working days can contain only letters, numbers, spaces and , & -",
    }),
  );

  if (!form.start_time) {
    errors.start_time = "Start time is required.";
  }

  if (!form.end_time) {
    errors.end_time = "End time is required.";
  } else if (form.start_time) {
    const minutes = timeToMinutes(form.end_time) - timeToMinutes(form.start_time);

    if (minutes <= 0) {
      errors.end_time = "End time must be later than start time.";
    } else if (minutes < LIMITS.minWorkMinutes) {
      errors.end_time = "Working hours must be at least 1 hour.";
    } else if (minutes > LIMITS.maxWorkMinutes) {
      errors.end_time = "Working hours cannot be more than 16 hours.";
    }
  }

  const startValid = isValidDateString(form.job_start_date);

  if (!form.job_start_date) {
    errors.job_start_date = "Job start date is required.";
  } else if (!startValid) {
    errors.job_start_date = "Enter a valid job start date.";
  } else if (form.job_start_date < minDate) {
    errors.job_start_date = "Job start date must be tomorrow or later.";
  } else if (form.job_start_date > addDays(minDate, LIMITS.maxDaysAhead)) {
    errors.job_start_date = "Job start date cannot be more than 1 year ahead.";
  }

  if (!form.job_end_date) {
    errors.job_end_date = "Job end date is required.";
  } else if (!isValidDateString(form.job_end_date)) {
    errors.job_end_date = "Enter a valid job end date.";
  } else if (startValid) {
    if (form.job_end_date < form.job_start_date) {
      errors.job_end_date = "Job end date cannot be before job start date.";
    } else if (
      form.job_end_date > addDays(form.job_start_date, LIMITS.maxJobSpanDays)
    ) {
      errors.job_end_date =
        "Job end date cannot be more than 1 year after the start date.";
    }
  }

  if (!form.application_deadline) {
    errors.application_deadline = "Application deadline is required.";
  } else if (!isValidDateString(form.application_deadline)) {
    errors.application_deadline = "Enter a valid application deadline.";
  } else if (form.application_deadline < minDate) {
    errors.application_deadline =
      "Application deadline must be tomorrow or later.";
  } else if (startValid && form.application_deadline > form.job_start_date) {
    errors.application_deadline =
      "Application deadline cannot be after the job start date.";
  }

  if (form.external_apply) {
    try {
      const url = new URL(form.external_apply_url.trim());
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password || form.external_apply_url.trim().length > 500) throw new Error("Invalid URL");
    } catch { errors.external_apply_url = "Enter a valid HTTPS company careers URL without credentials (max 500 characters)."; }
  }
  if (form.other_benefits.length > LIMITS.otherBenefitsMax) errors.other_benefits = "Other benefits must not exceed 1000 characters.";

  // ---- Listing type ----

  if (!LISTING_TYPES.includes(form.listing_type)) {
    errors.listing_type = "Please choose a listing type.";
  } else if (listing.ready) {
    if (form.listing_type === "FEATURED" && listing.featured <= 0) {
      errors.listing_type =
        "You have no featured credits left. Choose Normal, or buy a plan with featured credits.";
    }

    if (form.listing_type === "URGENT" && listing.urgent <= 0) {
      errors.listing_type =
        "You have no urgent credits left. Choose Normal, or buy a plan with urgent credits.";
    }
  }

  // Preserve existing backend payload; flag unsupported text before submission.
  for (const field of FREE_TEXT_FIELDS) {
    const value = form[field];
    if (typeof value === "string") {
      const message = immediateTextError(field, value);
      if (message) errors[field] = message;
    }
  }

  return errors;
}

// ==========================================
// DRAFT STORAGE (keeps unsent form data)
// ==========================================

const DRAFT_KEY = "post_job_draft_v1";
const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/** Saved dates may now be in the past; pull them back into the allowed range. */
function sanitizeDraftDates(form: JobForm): JobForm {
  const minDate = getTomorrow();
  const next = { ...form };

  if (!next.job_start_date || next.job_start_date < minDate) {
    next.job_start_date = minDate;
  }

  if (next.job_duration === "ONE_DAY") {
    next.job_end_date = next.job_start_date;
  } else if (!next.job_end_date || next.job_end_date < next.job_start_date) {
    next.job_end_date = next.job_start_date;
  }

  if (
    !next.application_deadline ||
    next.application_deadline < minDate ||
    next.application_deadline > next.job_start_date
  ) {
    next.application_deadline = next.job_start_date;
  }

  return next;
}

function loadDraft(): JobDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<JobDraft> | null;

    if (!parsed || typeof parsed !== "object" || !parsed.form) return null;

    if (
      typeof parsed.savedAt !== "number" ||
      Date.now() - parsed.savedAt > DRAFT_MAX_AGE_MS
    ) {
      localStorage.removeItem(DRAFT_KEY);
      return null;
    }

    const restoredPostalOptions = Array.isArray(parsed.villageOptions)
      ? parsed.villageOptions.filter((option) => option.pincode === parsed.form?.pincode)
      : [];
    const restoredPostal = restoredPostalOptions.find(
      (option) => String(option.id) === parsed.form?.location,
    );
    return {
      // Merge over defaults so newly added fields never end up undefined.
      form: sanitizeDraftDates({ ...createInitialForm(), ...parsed.form, job_latitude: "", job_longitude: "", salary_type: isPaymentUnit(parsed.form.salary_type) && (parsed.paymentUnitVersion === 2 || parsed.form.salary_type !== "DAILY" || Boolean(parsed.form.daily_wage)) ? parsed.form.salary_type : "", ...(parsed.form.manual_location ? { manual_location: false, pincode: "", state: "", district: "", location: "" } : { state: restoredPostal?.state_name ?? "", district: restoredPostal?.district_name ?? "", location: restoredPostal ? String(restoredPostal.id) : "" }) }),
      subcategories: Array.isArray(parsed.subcategories)
        ? parsed.subcategories
        : [],
      villageOptions: parsed.form.manual_location ? [] : restoredPostalOptions,
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

function saveDraft(draft: Omit<JobDraft, "savedAt">): void {
  try {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ ...draft, paymentUnitVersion: 2, savedAt: Date.now() }),
    );
  } catch {
    // Storage may be full or blocked (private mode); the form still works.
  }
}

function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}

function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data;

    const errors =
      data?.errors ??
      (data &&
      typeof data === "object" &&
      !("success" in data) &&
      !("message" in data) &&
      !("detail" in data)
        ? data
        : undefined);

    if (errors && typeof errors === "object") {
      const messages = Object.entries(errors)
        .map(([field, value]) => {
          const text = Array.isArray(value)
            ? value.join(", ")
            : String(value);

          return `${field.replace(/_/g, " ")}: ${text}`;
        })
        .join(" | ");

      if (messages) return messages;
    }

    if (typeof data?.message === "string") return data.message;
    if (typeof data?.detail === "string") return data.detail;

    if (!err.response) {
      return "Unable to connect to the server.";
    }
  }

  return err instanceof Error ? err.message : "Unable to post job.";
}

/** Success text based on the status the backend actually assigned. */
function getSuccessMessage(status?: JobStatus): string {
  switch (status) {
    case "PENDING_APPROVAL":
      return "Job created successfully and sent for admin approval.";
    case "PAYMENT_PENDING":
      return "Job created successfully. Complete the payment to send it for admin approval.";
    case "DRAFT":
      return "Job saved as a draft.";
    case "APPROVED":
    case "PUBLISHED":
      return "Job created and published successfully.";
    default:
      return "Job created successfully.";
  }
}

function toNumber(value: string): number {
  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
}

function scrollToTop(): void {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/** Short salary text for the review card. */
function salarySummary(form: JobForm): string {
  if (!isPaymentUnit(form.salary_type)) return "Select a payment unit";
  if (form.salary_type === "HOURLY") return form.hourly_wage ? `₹${form.hourly_wage} per hour` : "Not added";
  if (form.salary_type === "DAILY") {
    return form.daily_wage
      ? `₹${formatNumber(toNumber(form.daily_wage))} per day`
      : "Not added";
  }

  const period =
    form.salary_type === "MONTHLY"
      ? " per month"
      : form.salary_type === "YEARLY"
        ? " per year"
        : "";

  if (form.minimum_salary && form.maximum_salary) {
    return `₹${formatNumber(toNumber(form.minimum_salary))} - ₹${formatNumber(
      toNumber(form.maximum_salary),
    )}${period}`;
  }

  return form.salary_type === "NEGOTIABLE" ? "Negotiable" : "Not added";
}

/** Which stepper sections are complete (used for the checkmarks and progress bar). */
function getStepDone(
  form: JobForm,
  subcategoryRequired: boolean,
  errors: FormErrors,
): Record<string, boolean> {
  const dailyWage = toNumber(form.daily_wage);
  const minimumSalary = toNumber(form.minimum_salary);
  const maximumSalary = toNumber(form.maximum_salary);
  const minimumAge = toNumber(form.minimum_age);
  const maximumAge = toNumber(form.maximum_age);

  const salaryOk = isPaymentUnit(form.salary_type) && (
    form.salary_type === "HOURLY" ? Number(form.hourly_wage) > 0 : form.salary_type === "DAILY"
      ? dailyWage > 0
      : minimumSalary > 0 && maximumSalary >= minimumSalary);

  const clean = (id: string): boolean =>
    !(STEP_FIELDS[id] ?? []).some((field) => errors[field]);

  return {
    "step-basic":
      clean("step-basic") &&
      form.job_title.trim().length >= 3 &&
      form.job_description.trim().length >= 20 &&
      Boolean(form.job_category) &&
      (!subcategoryRequired || Boolean(form.job_subcategory)) &&
      toNumber(form.number_of_vacancies) > 0,

    "step-company":
      clean("step-company") &&
      (form.company_name.trim().length > 0 ||
        form.company_address.trim().length > 0),

    "step-salary":
      clean("step-salary") &&
      salaryOk &&
      minimumAge >= 18 &&
      maximumAge >= minimumAge,

    "step-location":
      clean("step-location") &&
      PINCODE_REGEX.test(form.pincode) &&
      (form.manual_location ? Boolean(form.manual_state.trim() && form.manual_district.trim()) : Boolean(form.state && form.district && form.location)) &&
      form.address.trim().length >= 5,

    "step-schedule":
      clean("step-schedule") &&
      Boolean(form.start_time) &&
      Boolean(form.end_time) &&
      form.start_time < form.end_time &&
      Boolean(form.job_start_date) &&
      form.job_end_date >= form.job_start_date &&
      Boolean(form.application_deadline) &&
      form.application_deadline <= form.job_start_date,

    "step-benefits":
      form.food_provided ||
      form.accommodation_provided ||
      form.transport_provided ||
      form.other_benefits.trim().length > 0,

    "step-application": clean("step-application") && (form.resume_required || form.external_apply),

    // Shows a checkmark once the user picks a promoted listing.
    "step-type": clean("step-type") && form.listing_type !== "NORMAL",
  };
}

// ==========================================
// POST JOB PAGE
// ==========================================

export default function PostJob() {
  // Read the saved draft once, when the page first mounts.
  const [initialDraft] = useState<JobDraft | null>(loadDraft);

  const [form, setForm] = useState<JobForm>(
    () => initialDraft?.form ?? createInitialForm(),
  );

  // Show a "draft restored" banner only when the draft has real content.
  const [draftRestored, setDraftRestored] = useState<boolean>(() =>
    Boolean(
      initialDraft &&
        (initialDraft.form.job_title.trim() ||
          initialDraft.form.job_description.trim()),
    ),
  );

  const [categories, setCategories] = useState<DropdownOption[]>([]);
  const [subcategories, setSubcategories] = useState<DropdownOption[]>(
    () => initialDraft?.subcategories ?? [],
  );
  const [loadingSubcategories, setLoadingSubcategories] = useState(false);
  const [employmentTypes, setEmploymentTypes] = useState<DropdownOption[]>([]);
  const [experienceLevels, setExperienceLevels] = useState<DropdownOption[]>([]);

  // Villages come straight from the pincode lookup response
  // (each record's `post_office` is the village name).
  const [villageOptions, setVillageOptions] = useState<
    PincodeLookupOption[]
  >(() => initialDraft?.villageOptions ?? []);
  const [loadingPincode, setLoadingPincode] = useState(false);
  const [pincodeLookupError, setPincodeLookupError] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const gpsRequest = useRef(0);
  useEffect(() => () => { gpsRequest.current++; }, []);

  function invalidateGpsRequest(): void {
    gpsRequest.current++;
    setGpsLoading(false);
  }


  const [loadingMasters, setLoadingMasters] = useState(true);

  const [submitting, setSubmitting] = useState(false);

  // Plan credits (featured / urgent) of the active subscription.
  const [eligibility, setEligibility] = useState<PostingEligibility | null>(null);
  const [freePlan, setFreePlan] = useState<SubscriptionPackage | null>(null);
  const [credits, setCredits] = useState<PlanCredits | null>(null);
  const [creditsLoading, setCreditsLoading] = useState(true);
  const [creditsError, setCreditsError] = useState(false);

  // Field-level validation: errors show once a field was visited or submit was tried.
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>(
    {},
  );
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Immediate red feedback for invalid characters, without deleting the input.
  const [immediateErrors, setImmediateErrors] = useState<FormErrors>({});

  // Global popup messages (success, errors, invalid text).
  const toast = useToast();
  const navigate = useNavigate();

  const [activeStep, setActiveStep] = useState(STEPS[0].id);

  const stepperRef = useRef<HTMLDivElement | null>(null);
  const stepNavRef = useRef<HTMLElement | null>(null);

  // Guards against out-of-order responses when the pincode changes quickly.
  const pincodeRequest = useRef(0);

  // Same guard for the subcategory list when the category changes quickly.
  const subcategoryRequest = useRef(0);

  const minDate = getTomorrow();

  // A subcategory is required only when the chosen category has some.
  const subcategoryRequired = subcategories.length > 0;

  // "Other" chosen: the user types the category / subcategory by hand.
  const isOtherCategory = form.job_category === OTHER_VALUE;
  const isOtherSubcategory = form.job_subcategory === OTHER_VALUE;

  const usableSubscriptions = eligibility?.subscriptions.filter((sub) => sub.is_active && sub.status === "ACTIVE" && sub.remaining_job_posts > 0) ?? [];
  const freeAvailable = eligibility?.can_activate_free_plan === true && freePlan !== null;
  const listingInfo: ListingInfo = {
    ready: !creditsLoading && !creditsError,
    featured: freeAvailable ? freePlan?.featured_jobs_included ?? 0 : usableSubscriptions.reduce((sum, sub) => sum + sub.remaining_featured_jobs, 0),
    urgent: freeAvailable ? freePlan?.urgent_jobs_included ?? 0 : usableSubscriptions.reduce((sum, sub) => sum + sub.remaining_urgent_jobs, 0),
  };

  // All current errors, and the subset that should be visible to the user.
  const errors: FormErrors = {
    ...validateJobForm(
      form,
      minDate,
      subcategoryRequired,
      categories,
      subcategories,
      listingInfo,
    ),
    ...immediateErrors,
  };

  const shown: FormErrors = {};

  (Object.keys(errors) as FormField[]).forEach((field) => {
    // Invalid symbols are shown immediately; missing/too-short values after
    // field blur or when the user attempts to submit.
    if (immediateErrors[field] || submitAttempted || touched[field]) {
      shown[field] = errors[field];
    }
  });

  const stepDone = getStepDone(form, subcategoryRequired, errors);
  const requiredSteps = STEPS.filter((step) => !step.optional);
  const requiredDoneCount = requiredSteps.filter(
    (step) => stepDone[step.id],
  ).length;
  const progress = Math.round((requiredDoneCount / requiredSteps.length) * 100);
  const activeIndex = Math.max(
    0,
    STEPS.findIndex((step) => step.id === activeStep),
  );

  // Sections that still contain a problem (listed after a failed submit).
  const stepsWithErrors = STEPS.filter((step) =>
    (STEP_FIELDS[step.id] ?? []).some((field) => errors[field]),
  );

  function showError(message: string): void {
    toast.error(message);
  }

  // ========================================
  // AUTO-SAVE DRAFT (so data survives leaving the page)
  // ========================================

  useEffect(() => {
    saveDraft({ form, subcategories, villageOptions });
  }, [form, subcategories, villageOptions]);

  // ========================================
  // LOAD PLAN CREDITS (featured / urgent)
  // ========================================

  const loadCredits = useCallback(async (): Promise<void> => {
    setCreditsLoading(true);
    setCreditsError(false);

    try {
      const result = await subscriptionService.getPostingEligibility();
      const history = result.subscriptions;
      setEligibility(result);
      const plans = result.can_activate_free_plan === true ? await subscriptionService.getEmployerPackages() : [];
      setFreePlan(plans.find((plan) => plan.is_free === true) ?? null);

      const active = history.find(
        (subscription) =>
          subscription.status === "ACTIVE" && subscription.is_active && subscription.remaining_job_posts > 0,
      );

      setCredits(
        active
          ? {
              planName: active.package_name || "Your plan",
              expiryDate: active.expiry_date,
              featuredLeft: active.remaining_featured_jobs ?? 0,
              featuredTotal: active.featured_jobs_included ?? 0,
              urgentLeft: active.remaining_urgent_jobs ?? 0,
              urgentTotal: active.urgent_jobs_included ?? 0,
            }
          : null,
      );
    } catch {
      setCredits(null);
      setEligibility(null);
      setFreePlan(null);
      setCreditsError(true);
    } finally {
      setCreditsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCredits();
  }, [loadCredits]);

  // ========================================
  // LOAD CATEGORY, JOB TYPE AND STATE DATA
  // ========================================

  useEffect(() => {
    let active = true;

    async function loadMasters(): Promise<void> {
      setLoadingMasters(true);

      try {
        const [
          categoryData,
          employmentTypeData,
          experienceLevelData,
        ] = await Promise.all([
          jobsService.getJobCategories(),
          jobsService.getEmploymentTypes(),
          jobsService.getExperienceLevels(),
        ]);

        if (!active) return;

        setCategories(categoryData);
        setEmploymentTypes(employmentTypeData);
        setExperienceLevels(experienceLevelData);
      } catch (err: unknown) {
        if (active) toast.error(getErrorMessage(err));
      } finally {
        if (active) setLoadingMasters(false);
      }
    }

    void loadMasters();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    profileService
      .getProfile()
      .then((profile) => {
        if (!active) return;

        // Only fill empty fields so a restored draft is never overwritten.
        setForm((current) => ({
          ...current,
          company_name: current.company_name || profile.business_name || "",
          company_address: current.company_address || profile.address || "",
        }));
      })
      .catch((err: unknown) => {
        if (active) {
          toast.error(
            `Saved company details could not be loaded. You can still enter them below. ${getErrorMessage(err)}`,
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // ========================================
  // STEPPER: HIGHLIGHT THE SECTION IN VIEW
  // ========================================

  useEffect(() => {
    if (loadingMasters) return;

    function updateActiveStep(): void {
      const stepperHeight = stepperRef.current?.offsetHeight ?? 0;
      const offset = stepperHeight + getStickyTopPx() + 24;

      let current = STEPS[0].id;

      for (const step of STEPS) {
        const element = document.getElementById(step.id);

        if (element && element.getBoundingClientRect().top - offset <= 0) {
          current = step.id;
        }
      }

      const reachedBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;

      if (reachedBottom) {
        current = STEPS[STEPS.length - 1].id;
      }

      setActiveStep(current);
    }

    updateActiveStep();

    window.addEventListener("scroll", updateActiveStep, { passive: true });
    window.addEventListener("resize", updateActiveStep);

    return () => {
      window.removeEventListener("scroll", updateActiveStep);
      window.removeEventListener("resize", updateActiveStep);
    };
  }, [loadingMasters]);

  // Keep the active step chip visible inside the (horizontally scrollable) stepper.
  useEffect(() => {
    const nav = stepNavRef.current;
    if (!nav) return;

    const button = nav.querySelector<HTMLElement>(
      `[data-step="${activeStep}"]`,
    );
    if (!button) return;

    nav.scrollTo({
      left: button.offsetLeft - nav.clientWidth / 2 + button.clientWidth / 2,
      behavior: "smooth",
    });
  }, [activeStep]);

  // Scroll the selected section below the sticky header and place keyboard
  // focus in its first usable form control when advancing between sections.
  function goToStep(id: string, focusFirstField = false): void {
    const element = document.getElementById(id);
    if (!element) return;

    const stepperHeight = stepperRef.current?.offsetHeight ?? 0;
    const top =
      element.getBoundingClientRect().top +
      window.scrollY -
      stepperHeight -
      getStickyTopPx() -
      12;

    setActiveStep(id);
    window.scrollTo({ top: Math.max(top, 0), behavior: "smooth" });

    if (focusFirstField) {
      // Focus immediately without interfering with the animated scroll.
      const firstField = element.querySelector<HTMLElement>(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      );
      firstField?.focus({ preventScroll: true });
    }
  }

  // Move forward only after the current section is valid. Optional sections
  // may be left blank, but invalid optional values must still be corrected.
  function continueToNextSection(currentStepId: string): void {
    const stepIndex = STEPS.findIndex((step) => step.id === currentStepId);
    if (stepIndex < 0 || stepIndex >= STEPS.length - 1) return;

    if (currentStepId === "step-basic" && loadingSubcategories) {
      toast.error("Please wait for job subcategories to finish loading.");
      return;
    }
    if (currentStepId === "step-location" && gpsLoading) {
      toast.error("Please wait for location capture to finish.");
      return;
    }
    if (currentStepId === "step-location" && loadingPincode) {
      toast.error("Please wait for the pincode lookup to finish.");
      return;
    }

    const firstInvalid = (STEP_FIELDS[currentStepId] ?? []).find(
      (field) => errors[field],
    );

    if (firstInvalid) {
      setTouched((previous) => ({
        ...previous,
        ...Object.fromEntries(
          (STEP_FIELDS[currentStepId] ?? []).map((field) => [field, true]),
        ),
      }));
      toast.error("Please correct the highlighted fields before continuing.");
      focusFirstInvalid(firstInvalid);
      return;
    }

    goToStep(STEPS[stepIndex + 1].id, true);
  }

  // Keyboard-friendly progression: Tab on the final enabled control in a
  // section advances to the next section, with its first input focused.
  function handleSectionKeyDown(event: ReactKeyboardEvent<HTMLFormElement>): void {
    if (event.key !== "Tab" || event.shiftKey || event.defaultPrevented) return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const section = target.closest<HTMLElement>("section[id^='step-']");
    if (!section) return;
    const controls = Array.from(
      section.querySelectorAll<HTMLElement>(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      ),
    ).filter((control) => control.getClientRects().length > 0);
    if (controls[controls.length - 1] !== target) return;
    const index = STEPS.findIndex((step) => step.id === section.id);
    if (index < 0 || index === STEPS.length - 1) return;
    event.preventDefault();
    continueToNextSection(section.id);
  }

  // ========================================
  // FORM FIELD UPDATE
  // ========================================

  function updateField(field: FormField, value: string | boolean): void {
    const locationChanged = ["address", "manual_state", "manual_district"].includes(field) && form[field] !== value;
    if (locationChanged || field === "job_latitude" || field === "job_longitude") invalidateGpsRequest();
    setForm((previous) => {
      const next: JobForm = { ...previous, [field]: value };
      if (locationChanged) {
        next.job_latitude = "";
        next.job_longitude = "";
      }

      if (field === "salary_type" && value !== previous.salary_type) {
        next.hourly_wage = "";
        next.daily_wage = "";
        next.minimum_salary = "";
        next.maximum_salary = "";
      }

      // Leaving "Other" in the subcategory list forgets the typed subcategory.
      if (field === "job_subcategory" && value !== OTHER_VALUE) {
        next.custom_subcategory = "";
      }

      // Keep dates consistent with each other.
      if (field === "job_start_date" || field === "job_duration") {
        if (next.job_duration === "ONE_DAY") {
          next.job_end_date = next.job_start_date;
        } else if (next.job_end_date < next.job_start_date) {
          next.job_end_date = next.job_start_date;
        }

        if (next.application_deadline > next.job_start_date) {
          next.application_deadline = next.job_start_date;
        }
      }

      return next;
    });
  }

  function handleTextChange(
    event: ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ): void {
    const { name, value } = event.currentTarget;
    if (!(name in form)) return;

    const field = name as FormField;
    const message = immediateTextError(field, value);

    // Show the popup once per new problem (not on every keystroke).
    if (message && immediateErrors[field] !== message) {
      toast.error(message, { title: "Invalid input" });
    }

    setImmediateErrors((previous) => {
      if ((previous[field] || "") === message) return previous;
      const next = { ...previous };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });

    // A typed subcategory that is no longer used must not keep an old error.
    if (field === "job_subcategory" && value !== OTHER_VALUE) {
      setImmediateErrors((previous) => {
        if (!previous.custom_subcategory) return previous;
        const next = { ...previous };
        delete next.custom_subcategory;
        return next;
      });
    }

    // Do not silently strip invalid text. The field remains editable
    // and the user sees what needs correction right underneath it.
    updateField(field, value);
  }

  function handleCheckboxChange(event: ChangeEvent<HTMLInputElement>): void {
    const { name, checked } = event.target;

    updateField(name as FormField, checked);
  }

  /** One-tap working days (clears any old error for the field). */
  function applyWorkingDays(value: string): void {
    setImmediateErrors((previous) => {
      if (!previous.working_days) return previous;
      const next = { ...previous };
      delete next.working_days;
      return next;
    });

    updateField("working_days", value);
  }

  /**
   * One blur handler for the whole form: marks the field as visited
   * (so its error can show) and cleans up extra spaces in text fields.
   */
  function handleBlur(event: ReactFocusEvent<HTMLFormElement>): void {
    const target: EventTarget = event.target;

    if (
      !(
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      )
    ) {
      return;
    }

    const name = target.name as FormField;

    if (!name) return;

    setTouched((previous) => (previous[name] ? previous : { ...previous, [name]: true }));

    const isSingle = SINGLE_LINE_FIELDS.includes(name);
    const isMulti = MULTI_LINE_FIELDS.includes(name);

    if (!isSingle && !isMulti) return;

    setForm((previous) => {
      const current = previous[name];

      if (typeof current !== "string") return previous;

      const cleaned = isSingle
        ? normalizeSpaces(current)
        : normalizeMultiline(current);

      return cleaned === current ? previous : { ...previous, [name]: cleaned };
    });
  }

  // ========================================
  // CATEGORY -> SUBCATEGORY
  // ========================================

  async function handleCategoryChange(
    event: ChangeEvent<HTMLSelectElement>,
  ): Promise<void> {
    const categoryId = event.target.value;

    const requestId = ++subcategoryRequest.current;

    // Changing the category always clears the old subcategory
    // and anything typed for "Other".
    setForm((previous) => ({
      ...previous,
      job_category: categoryId,
      custom_category: "",
      job_subcategory: "",
      custom_subcategory: "",
    }));

    setImmediateErrors((previous) => {
      if (!previous.custom_category && !previous.custom_subcategory) {
        return previous;
      }
      const next = { ...previous };
      delete next.custom_category;
      delete next.custom_subcategory;
      return next;
    });

    setSubcategories([]);

    if (!categoryId) {
      setLoadingSubcategories(false);
      return;
    }

    // "Other": there is no list to load, the user types both names.
    if (categoryId === OTHER_VALUE) {
      setLoadingSubcategories(false);
      return;
    }

    setLoadingSubcategories(true);

    try {
      const data = await jobsService.getJobSubCategories(Number(categoryId));

      if (requestId !== subcategoryRequest.current) return;

      setSubcategories(data);
    } catch (err: unknown) {
      if (requestId === subcategoryRequest.current) {
        toast.error(getErrorMessage(err));
      }
    } finally {
      if (requestId === subcategoryRequest.current) {
        setLoadingSubcategories(false);
      }
    }
  }

  // ========================================
  // PINCODE -> STATE, DISTRICT, VILLAGE
  // ========================================

  /** Select a village and build the suggested address from it. */
  function applyVillage(option: PincodeLookupOption): void {
    invalidateGpsRequest();
    const suggestedAddress = [
      option.post_office,
      option.district_name,
      option.state_name,
    ]
      .filter(Boolean)
      .join(", ");

    setForm((previous) => ({
      ...previous,
      location: String(option.id),
      state: option.state_name,
      district: option.district_name,
      manual_location: false,
      address: suggestedAddress,
      job_latitude: "",
      job_longitude: "",
    }));
  }

  async function handlePincodeChange(
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const rawPincode = event.currentTarget.value;
    const pincode = rawPincode.replace(/\D/g, "").slice(0, 6);

    if (rawPincode !== pincode) {
      toast.error("Pincode must contain digits only (maximum 6).", {
        title: "Invalid input",
      });
    }

    setImmediateErrors((previous) => {
      const message = rawPincode !== pincode
        ? "Pincode must contain digits only (maximum 6)."
        : "";
      const next = { ...previous };
      if (message) next.pincode = message;
      else delete next.pincode;
      return next;
    });

    await lookupPostalLocation(pincode);
  }

  async function lookupPostalLocation(pincode: string): Promise<void> {
    const requestId = ++pincodeRequest.current;
    setPincodeLookupError("");

    invalidateGpsRequest();
    // Any change of pincode resets the dependent fields.
    setForm((previous) => ({
      ...previous,
      pincode,
      state: "",
      district: "",
      location: "",
      manual_location: false,
      manual_district: "",
      manual_state: "",
      job_latitude: "",
      job_longitude: "",
    }));

    setVillageOptions([]);

    if (pincode.length !== 6) {
      setLoadingPincode(false);
      return;
    }

    setLoadingPincode(true);

    try {
      const result = await jobsService.lookupPincodeDetails(pincode);
      const data = result.options;

      if (requestId !== pincodeRequest.current) return;

      setVillageOptions(data);

      if (data.length === 0) {
        const manualAllowed = result.manual_entry_allowed === true;
        setForm((previous) => ({ ...previous, manual_location: manualAllowed }));
        if (!manualAllowed) {
          setPincodeLookupError("No postal record was returned. Manual entry is not available for this lookup. Please retry or check the pincode.");
        }
        return;
      }

      // Postal records are authoritative. A missing state/district master
      // entry must not prevent selecting an existing postal record.
      if (data.length === 1) {
        applyVillage(data[0]);
      }
      // For multiple records, selecting the village fills its own district
      // and state, including when records cross district boundaries.
    } catch (err: unknown) {
      if (requestId === pincodeRequest.current) {
        const message = getErrorMessage(err);
        setPincodeLookupError(message);
        toast.error(message);
      }
    } finally {
      if (requestId === pincodeRequest.current) {
        setLoadingPincode(false);
      }
    }
  }

  function handleVillageChange(event: ChangeEvent<HTMLSelectElement>): void {
    const selectedId = event.target.value;

    if (!selectedId) {
      invalidateGpsRequest();
      setForm((previous) => ({ ...previous, location: "", state: "", district: "", job_latitude: "", job_longitude: "" }));
      return;
    }

    const option = villageOptions.find(
      (village) => String(village.id) === selectedId,
    );

    if (option) applyVillage(option);
  }

  // ========================================
  // RESET FORM
  // ========================================

  /** Clears the whole form. `keep` lets us hold on to values worth keeping. */
  function resetForm(keep?: Partial<JobForm>): void {
    invalidateGpsRequest();
    pincodeRequest.current++;
    subcategoryRequest.current++;

    setForm({ ...createInitialForm(), ...keep });
    setSubcategories([]);
    setLoadingSubcategories(false);
    setVillageOptions([]);
    setPincodeLookupError("");
    setLoadingPincode(false);
    setTouched({});
    setSubmitAttempted(false);
    setImmediateErrors({});
  }

  function handleStartFresh(): void {
    clearDraft();
    resetForm({
      company_name: form.company_name,
      company_address: form.company_address,
    });
    setDraftRestored(false);
    scrollToTop();
  }

  // ========================================
  // SUBMIT JOB
  // ========================================

  /** Scrolls to and focuses the first invalid field. */
  function focusFirstInvalid(field: FormField): void {
    // State and district are read-only (filled from pincode), so point to the pincode.
    const target: FormField =
      field === "state" || field === "district" ? "pincode" : field;

    const element = document.querySelector<HTMLElement>(
      `[name="${target}"]`,
    );

    if (!element) return;

    element.scrollIntoView({ behavior: "smooth", block: "center" });
    element.focus({ preventScroll: true });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (submitting) return;
    if (gpsLoading) { showError("Please wait for location capture to finish."); return; }

    setSubmitAttempted(true);

    if (loadingSubcategories) {
      showError("Subcategories are still loading. Please wait a moment.");
      return;
    }

    if (loadingPincode) {
      showError("Pincode details are still loading. Please wait a moment.");
      return;
    }

    const invalidFields = FIELD_ORDER.filter((field) => errors[field]);

    if (invalidFields.length > 0) {
      toast.error(
        `Please correct the ${invalidFields.length} highlighted field${
          invalidFields.length === 1 ? "" : "s"
        } below and submit again.`,
      );
      focusFirstInvalid(invalidFields[0]);
      return;
    }

    // Narrow the form-only empty value before constructing the API payload.
    const salaryType = form.salary_type;
    if (!isPaymentUnit(salaryType)) {
      showError("Please select a payment unit.");
      focusFirstInvalid("salary_type");
      return;
    }

    const title = normalizeSpaces(form.job_title);
    const description = normalizeMultiline(form.job_description);

    const address = form.address.trim();

    const vacancies = Math.floor(toNumber(form.number_of_vacancies));
    const minimumAge = Math.floor(toNumber(form.minimum_age));
    const maximumAge = Math.floor(toNumber(form.maximum_age));

    const dailyWage = toNumber(form.daily_wage);
    const minimumSalary = toNumber(form.minimum_salary);
    const maximumSalary = toNumber(form.maximum_salary);

    const hasSalaryRange = form.salary_type !== "DAILY" && form.salary_type !== "HOURLY";

    if (creditsLoading || creditsError || !eligibility) { showError("Please check your posting credits before submitting."); return; }
    const featured = form.listing_type === "FEATURED";
    const urgent = form.listing_type === "URGENT";
    const canUseFree = freeAvailable && freePlan !== null && vacancies <= (freePlan.max_vacancies_per_job ?? 0) && (!featured || (freePlan.featured_jobs_included ?? 0) > 0) && (!urgent || (freePlan.urgent_jobs_included ?? 0) > 0);
    if (!subscriptionService.canUsePostingCredits(eligibility.subscriptions, vacancies, featured, urgent) && !canUseFree) { showError("No available plan covers this job, vacancies and selected promotion. Please review your plans."); return; }

    setSubmitting(true);

    try {
      if (form.manual_location) {
        const lookup = await jobsService.lookupPincodeDetails(form.pincode);
        if (!lookup.manual_entry_allowed || lookup.options.length > 0) {
          setForm((previous) => ({ ...previous, manual_location: false, location: "", state: "", district: "" }));
          setVillageOptions([]);
          setPincodeLookupError("Postal availability changed. Retry the pincode lookup.");
          showError("Manual entry is no longer available. Please enter the pincode again to select a postal record.");
          return;
        }
      }
      // ---- Category / subcategory ----
      // Existing ids are used as they are. When the user chose "Other", the
      // typed names are sent to the backend, which creates (or reuses) a real
      // category / subcategory record and returns its id.
      let categoryId = Number(form.job_category);
      let subcategoryId: number | null = form.job_subcategory
        ? Number(form.job_subcategory)
        : null;

      let createdCustomCategory = false;

      // User selected "Other" as the category (the subcategory is typed too).
      if (isOtherCategory) {
        const categoryResult = await jobsService.suggestJobCategory(
          normalizeSpaces(form.custom_category),
        );

        categoryId = categoryResult.option.id;
        createdCustomCategory = true;

        const subcategoryResult = await jobsService.suggestJobSubCategory(
          categoryId,
          normalizeSpaces(form.custom_subcategory),
        );

        subcategoryId = subcategoryResult.option.id;
      }

      // Existing category, but the user selected "Other" as the subcategory.
      if (!isOtherCategory && isOtherSubcategory) {
        const subcategoryResult = await jobsService.suggestJobSubCategory(
          categoryId,
          normalizeSpaces(form.custom_subcategory),
        );

        subcategoryId = subcategoryResult.option.id;
      }

      // ---- Company details ----
      const companyName = normalizeSpaces(form.company_name);
      const companyAddress = normalizeMultiline(form.company_address);

      if (companyName || companyAddress) {
        await profileService.updateBusinessDetails({
          business_name: companyName || undefined,
          address: companyAddress || undefined,
        });
      }

      // ---- Create the job ----
      // Built as a variable so the new is_featured / is_urgent fields are
      // accepted even before they are added to the createJob payload type.
      const jobPayload: CreateJobPayload = {
        company_name: companyName,
        company_address: companyAddress,
        job_title: title,

        job_category: categoryId,
        job_subcategory: subcategoryId,

        employment_type: form.employment_type
          ? Number(form.employment_type)
          : null,

        experience_level: form.experience_level
          ? Number(form.experience_level)
          : null,

        job_duration: form.job_duration,

        job_description: description,
        responsibilities: normalizeMultiline(form.responsibilities),
        requirements: normalizeMultiline(form.requirements),

        salary_type: salaryType,
        daily_wage: form.salary_type === "DAILY" ? dailyWage : 0,
        hourly_wage: form.salary_type === "HOURLY" ? form.hourly_wage : 0,
        minimum_salary: hasSalaryRange ? minimumSalary : 0,
        maximum_salary: hasSalaryRange ? maximumSalary : 0,

        number_of_vacancies: vacancies,

        address,
        ...(form.job_latitude.trim() && form.job_longitude.trim() ? { job_latitude: Number(form.job_latitude).toFixed(7), job_longitude: Number(form.job_longitude).toFixed(7) } : {}),
        ...(form.manual_location ? { manual_location: true, manual_pincode: form.pincode, manual_district: form.manual_district.trim(), manual_state: form.manual_state.trim() } : { postal_location_id: Number(form.location) }),

        working_days: normalizeSpaces(form.working_days),
        start_time: form.start_time,
        end_time: form.end_time,

        job_start_date: form.job_start_date,
        job_end_date: form.job_end_date,
        application_deadline: form.application_deadline,

        gender_preference: form.gender_preference,
        minimum_age: minimumAge,
        maximum_age: maximumAge,

        food_provided: form.food_provided,
        accommodation_provided: form.accommodation_provided,
        transport_provided: form.transport_provided,
        other_benefits: normalizeMultiline(form.other_benefits),
        resume_required: !form.external_apply && form.resume_required,
        external_apply: form.external_apply,
        external_apply_url: form.external_apply ? form.external_apply_url.trim() : "",

        // Listing type: Normal sends both flags as false.
        is_featured: form.listing_type === "FEATURED",
        is_urgent: form.listing_type === "URGENT",
      };

      const createdJob = await jobsService.createJob(jobPayload);

      toast.success(getSuccessMessage(createdJob?.status), {
        title: "Job posted",
        duration: 8000,
        actionLabel: "View my jobs",
        onAction: () => navigate("/contractor/manage-jobs"),
      });

      // Job is posted, so the saved draft is no longer needed.
      clearDraft();
      setDraftRestored(false);

      // A new category was created: refresh the list so it shows up next time.
      if (createdCustomCategory) {
        jobsService
          .getJobCategories()
          .then((data) => setCategories(data))
          .catch(() => {
            // The job is already posted; the list refreshes on the next visit.
          });
      }

      // Featured / urgent credits may have been used: refresh them.
      void loadCredits();

      // Keep the company details; they are saved to the profile anyway.
      resetForm({
        company_name: companyName,
        company_address: companyAddress,
      });

      scrollToTop();
    } catch (err: unknown) {
      showError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  // ========================================
  // UI
  // ========================================

  const pincodeComplete = form.pincode.length === 6;

  const salaryBounds = SALARY_LIMITS[form.salary_type] ?? SALARY_LIMITS.MONTHLY;

  const selectedVillage = villageOptions.find(
    (village) => String(village.id) === form.location,
  );

  const hasPlan = Boolean(credits) || freeAvailable;

  return (
    <main className="min-h-screen bg-surface-page pb-6 text-body sm:pb-8">
      <div className="mx-auto w-full min-w-0 max-w-4xl px-2 sm:px-4">
        {/* PAGE HEADER */}

        <header className="ui-employer-header !bg-orange-600 !bg-none flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
            <BriefcaseBusiness size={18} />
          </span>

          <div className="min-w-0">
            <h1 className="text-base font-semibold leading-tight text-white sm:text-page-title">
              Post a New Job
            </h1>

            <p className="mt-0.5 text-xs leading-5 text-white/90">
              Fill in the details step by step. After you submit, the job is
              sent to the admin for approval.
            </p>
          </div>
        </header>

        {/* DRAFT RESTORED BANNER */}

        {draftRestored && !loadingMasters && (
          <div
            role="status"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-orange-600 bg-orange-50 px-3 py-2.5 text-xs text-orange-800"
          >
            <span className="flex items-start gap-2">
              <Info size={15} className="mt-0.5 shrink-0" />
              We restored the job you were filling in earlier.
            </span>

            <span className="flex gap-3">
              <button
                type="button"
                onClick={handleStartFresh}
                className="font-semibold text-orange-800 underline"
              >
                Start fresh
              </button>

              <button
                type="button"
                onClick={() => setDraftRestored(false)}
                className="font-semibold text-content-muted hover:text-content-secondary"
              >
                Dismiss
              </button>
            </span>
          </div>
        )}

        {loadingMasters ? (
          <div className="mt-4 flex items-center justify-center rounded-xl border border-line-default bg-white py-12">
            <div
              role="status"
              className="flex items-center gap-2.5 text-xs font-semibold text-content-secondary"
            >
              <Loader2 size={18} className="animate-spin text-orange-600" />
              Loading job form...
            </div>
          </div>
        ) : (
          <>
            {/* STICKY STEPPER */}

            <div
              ref={stepperRef}
              className="sticky top-[57px] z-40 mt-3 border-b border-line-default bg-surface-page/95 px-2 py-2 sm:px-3 backdrop-blur sm:top-[65px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] font-medium text-content-muted">
                <span>
                  Step <NumericValue>{activeIndex + 1}</NumericValue> of{" "}
                  <NumericValue>{STEPS.length}</NumericValue>:{" "}
                  <span className="font-semibold text-content-primary">
                    {STEPS[activeIndex].label}
                  </span>
                </span>

                <span>
                  <NumericValue>{requiredDoneCount}</NumericValue>/
                  <NumericValue>{requiredSteps.length}</NumericValue> required
                  sections done
                </span>
              </div>

              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                aria-label="Form completion"
                className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-muted"
              >
                <div
                  className="h-full rounded-full bg-orange-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <nav
                ref={stepNavRef}
                aria-label="Job form steps"
                className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {STEPS.map((step, index) => {
                  const isActive = step.id === activeStep;
                  const isDone = stepDone[step.id];

                  return (
                    <button
                      key={step.id}
                      type="button"
                      data-step={step.id}
                      aria-label={step.label}
                      aria-current={isActive ? "step" : undefined}
                      onClick={() => goToStep(step.id)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        isActive
                          ? "border-orange-600 bg-orange-600 text-white"
                          : isDone
                            ? "border-status-success-light bg-status-success-light text-status-success"
                            : "border-line-default bg-white text-content-secondary hover:bg-surface-muted"
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                          isActive
                            ? "bg-white/20 text-white"
                            : isDone
                              ? "bg-status-success text-white"
                              : "bg-surface-muted text-content-muted"
                        }`}
                      >
                        {isDone && !isActive ? (
                          <Check size={10} strokeWidth={3} />
                        ) : (
                          index + 1
                        )}
                      </span>

                      <span className={isActive ? "" : "hidden sm:inline"}>
                        {step.label}
                      </span>

                      {step.optional && (isActive || !isDone) && (
                        <span
                          className={`hidden text-[10px] font-normal sm:inline ${
                            isActive ? "text-white/90" : "text-content-muted"
                          }`}
                        >
                          Optional
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <form
              onSubmit={handleSubmit}
              onBlur={handleBlur}
              onKeyDown={handleSectionKeyDown}
              noValidate
              className="mt-3 space-y-3"
            >
              {/* BASIC DETAILS */}

              <FormSection
                id="step-basic"
                icon={<BriefcaseBusiness size={16} />}
                title="Basic Job Details"
                description="Describe the work and select the correct category."
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <Field
                    label="Job Title *"
                    fieldName="job_title"
                    error={shown.job_title}
                    hint={`${form.job_title.length}/${LIMITS.titleMax}`}
                  >
                    <input
                      name="job_title"
                      value={form.job_title}
                      onChange={handleTextChange}
                      required
                      maxLength={LIMITS.titleMax}
                      placeholder="Example: Delivery Executive"
                      aria-invalid={Boolean(shown.job_title)}
                      aria-describedby={shown.job_title ? "field-error-job_title" : undefined}
                      className={inputClass(shown.job_title)}
                    />
                  </Field>

                  <Field label="Job Duration *" fieldName="job_duration" error={shown.job_duration}>
                    <select
                      name="job_duration"
                      value={form.job_duration}
                      onChange={handleTextChange}
                      aria-invalid={Boolean(shown.job_duration)}
                      aria-describedby={shown.job_duration ? "field-error-job_duration" : undefined}
                      className={inputClass(shown.job_duration)}
                    >
                      <option value="ONE_DAY">One Day</option>
                      <option value="SHORT_TERM">Short Term</option>
                      <option value="PART_TIME">Part Time</option>
                      <option value="FULL_TIME">Full Time</option>
                    </select>
                  </Field>

                  {/* CATEGORY (+ typed category when "Other" is chosen) */}
                  <div className="space-y-3">
                    <Field label="Job Category *" fieldName="job_category" error={shown.job_category}>
                      <select
                        name="job_category"
                        value={form.job_category}
                        onChange={(event) => void handleCategoryChange(event)}
                        required
                        aria-invalid={Boolean(shown.job_category)}
                        aria-describedby={shown.job_category ? "field-error-job_category" : undefined}
                        className={inputClass(shown.job_category)}
                      >
                        <option value="">Select category</option>

                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}

                        <option value={OTHER_VALUE}>Other (not in list)</option>
                      </select>
                    </Field>

                    {isOtherCategory && (
                      <Field
                        label="Type your category *"
                        fieldName="custom_category"
                        error={shown.custom_category}
                        hint={`${form.custom_category.length}/${CUSTOM_LABEL_MAX}`}
                      >
                        <input
                          name="custom_category"
                          value={form.custom_category}
                          onChange={handleTextChange}
                          maxLength={CUSTOM_LABEL_MAX}
                          placeholder="Example: Solar panel work"
                          aria-invalid={Boolean(shown.custom_category)}
                          aria-describedby={shown.custom_category ? "field-error-custom_category" : undefined}
                          className={inputClass(shown.custom_category)}
                        />
                      </Field>
                    )}
                  </div>

                  {/* SUBCATEGORY (+ typed subcategory when "Other" is chosen) */}
                  <div className="space-y-3">
                    {isOtherCategory ? (
                      <Field
                        label="Job Subcategory *"
                        fieldName="custom_subcategory"
                        error={shown.custom_subcategory}
                        hint={`${form.custom_subcategory.length}/${CUSTOM_LABEL_MAX}`}
                      >
                        <input
                          name="custom_subcategory"
                          value={form.custom_subcategory}
                          onChange={handleTextChange}
                          maxLength={CUSTOM_LABEL_MAX}
                          placeholder="Type your subcategory"
                          aria-invalid={Boolean(shown.custom_subcategory)}
                          aria-describedby={shown.custom_subcategory ? "field-error-custom_subcategory" : undefined}
                          className={inputClass(shown.custom_subcategory)}
                        />
                      </Field>
                    ) : (
                      <>
                        <Field
                          label={
                            subcategoryRequired
                              ? "Job Subcategory *"
                              : "Job Subcategory"
                          }
                          fieldName="job_subcategory"
                          error={shown.job_subcategory}
                        >
                          <div className="relative">
                            <select
                              name="job_subcategory"
                              value={form.job_subcategory}
                              onChange={handleTextChange}
                              required={subcategoryRequired}
                              disabled={
                                !form.job_category || loadingSubcategories
                              }
                              aria-invalid={Boolean(shown.job_subcategory)}
                              aria-describedby={shown.job_subcategory ? "field-error-job_subcategory" : undefined}
                              className={inputClass(shown.job_subcategory)}
                            >
                              <option value="">
                                {!form.job_category
                                  ? "Select category first"
                                  : loadingSubcategories
                                    ? "Loading subcategories..."
                                    : subcategories.length === 0
                                      ? "None listed, choose Other"
                                      : "Select subcategory"}
                              </option>

                              {subcategories.map((subcategory) => (
                                <option key={subcategory.id} value={subcategory.id}>
                                  {subcategory.name}
                                </option>
                              ))}

                              {form.job_category && !loadingSubcategories && (
                                <option value={OTHER_VALUE}>
                                  Other (not in list)
                                </option>
                              )}
                            </select>

                            {loadingSubcategories && (
                              <Loader2
                                size={16}
                                className="absolute right-8 top-1/2 -translate-y-1/2 animate-spin text-orange-600"
                                aria-label="Loading subcategories"
                              />
                            )}
                          </div>
                        </Field>

                        {isOtherSubcategory && (
                          <Field
                            label="Type your subcategory *"
                            fieldName="custom_subcategory"
                            error={shown.custom_subcategory}
                            hint={`${form.custom_subcategory.length}/${CUSTOM_LABEL_MAX}`}
                          >
                            <input
                              name="custom_subcategory"
                              value={form.custom_subcategory}
                              onChange={handleTextChange}
                              maxLength={CUSTOM_LABEL_MAX}
                              placeholder="Type your subcategory"
                              aria-invalid={Boolean(shown.custom_subcategory)}
                              aria-describedby={shown.custom_subcategory ? "field-error-custom_subcategory" : undefined}
                              className={inputClass(shown.custom_subcategory)}
                            />
                          </Field>
                        )}
                      </>
                    )}
                  </div>

                  <Field label="Employment Type">
                    <select
                      name="employment_type"
                      value={form.employment_type}
                      onChange={handleTextChange}
                      className={inputClass()}
                    >
                      <option value="">Select employment type</option>

                      {employmentTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.name}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Experience Required">
                    <select
                      name="experience_level"
                      value={form.experience_level}
                      onChange={handleTextChange}
                      className={inputClass()}
                    >
                      <option value="">Any experience level</option>
                      {experienceLevels.map((level) => (
                        <option key={level.id} value={level.id}>
                          {level.name}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-content-muted">
                      Optional. Choose the experience level suitable for this job.
                    </p>
                  </Field>

                  <Field
                    label="Vacancies *"
                    fieldName="number_of_vacancies"
                    error={shown.number_of_vacancies}
                  >
                    <div className="relative">
                      <Users
                        size={16}
                        className="pointer-events-none absolute left-3 top-2.5 text-content-muted"
                      />

                      <input
                        name="number_of_vacancies"
                        type="number"
                        inputMode="numeric"
                        min={LIMITS.vacanciesMin}
                        max={LIMITS.vacanciesMax}
                        step="1"
                        value={form.number_of_vacancies}
                        onChange={handleTextChange}
                        onKeyDown={blockNonIntegerKeys}
                        required
                        aria-invalid={Boolean(shown.number_of_vacancies)}
                        aria-describedby={shown.number_of_vacancies ? "field-error-number_of_vacancies" : undefined}
                        className={`${inputClass(shown.number_of_vacancies)} pl-9`}
                      />
                    </div>
                  </Field>
                </div>

                <div className="mt-4">
                  <Field
                    label="Job Description *"
                    fieldName="job_description"
                    error={shown.job_description}
                    hint={`${form.job_description.length}/${LIMITS.descriptionMax}`}
                  >
                    <textarea
                      name="job_description"
                      value={form.job_description}
                      onChange={handleTextChange}
                      maxLength={LIMITS.descriptionMax}
                      rows={4}
                      required
                      placeholder="Describe the job, work expected, and daily responsibilities."
                      aria-invalid={Boolean(shown.job_description)}
                      aria-describedby={shown.job_description ? "field-error-job_description" : undefined}
                      className={inputClass(shown.job_description)}
                    />
                  </Field>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <Field label="Responsibilities" fieldName="responsibilities" error={shown.responsibilities}>
                    <textarea
                      name="responsibilities"
                      value={form.responsibilities}
                      onChange={handleTextChange}
                      maxLength={LIMITS.detailsMax}
                      rows={3}
                      placeholder="Example: Deliver orders safely and on time."
                      aria-invalid={Boolean(shown.responsibilities)}
                      aria-describedby={shown.responsibilities ? "field-error-responsibilities" : undefined}
                      className={inputClass(shown.responsibilities)}
                    />
                  </Field>

                  <Field label="Requirements" fieldName="requirements" error={shown.requirements}>
                    <textarea
                      name="requirements"
                      value={form.requirements}
                      onChange={handleTextChange}
                      maxLength={LIMITS.detailsMax}
                      rows={3}
                      placeholder="Example: Valid driving licence required."
                      aria-invalid={Boolean(shown.requirements)}
                      aria-describedby={shown.requirements ? "field-error-requirements" : undefined}
                      className={inputClass(shown.requirements)}
                    />
                  </Field>
                </div>

                <ContinueButton onClick={() => continueToNextSection("step-basic")} />
              </FormSection>

              {/* COMPANY DETAILS (OPTIONAL) */}

              <FormSection
                id="step-company"
                icon={<Building2 size={16} />}
                title="Company Details (Optional)"
                description="Add your company information. You can skip this section."
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Company Name" fieldName="company_name" error={shown.company_name}>
                    <input
                      name="company_name"
                      value={form.company_name}
                      onChange={handleTextChange}
                      maxLength={LIMITS.companyNameMax}
                      placeholder="Enter your company name"
                      aria-invalid={Boolean(shown.company_name)}
                      aria-describedby={shown.company_name ? "field-error-company_name" : undefined}
                      className={inputClass(shown.company_name)}
                    />
                  </Field>

                  <Field label="Company Address" fieldName="company_address" error={shown.company_address}>
                    <textarea
                      name="company_address"
                      value={form.company_address}
                      onChange={handleTextChange}
                      maxLength={LIMITS.companyAddressMax}
                      rows={2}
                      placeholder="Enter your company address"
                      aria-invalid={Boolean(shown.company_address)}
                      aria-describedby={shown.company_address ? "field-error-company_address" : undefined}
                      className={inputClass(shown.company_address)}
                    />
                  </Field>
                </div>

                <p className="mt-3 text-[11px] leading-5 text-content-muted">
                  These details are saved to your profile and filled in
                  automatically the next time you post a job.
                </p>

                <ContinueButton onClick={() => continueToNextSection("step-company")} />
              </FormSection>

              {/* SALARY */}

              <FormSection
                id="step-salary"
                icon={<IndianRupee size={16} />}
                title="Salary and Payment Details"
                description="Choose how workers will be paid, then enter the amount and candidate preferences."
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="min-w-0 md:col-span-2">
                    <label htmlFor="salary_type" className="mb-1.5 block text-sm font-semibold text-content-primary">
                      Payment Unit <span className="text-status-danger">*</span>
                    </label>
                    <select
                      id="salary_type"
                      name="salary_type"
                      value={form.salary_type}
                      onChange={handleTextChange}
                      required
                      disabled={submitting}
                      aria-invalid={Boolean(shown.salary_type)}
                      aria-describedby={shown.salary_type ? "payment-unit-help field-error-salary_type" : "payment-unit-help"}
                      className={`${inputClass(shown.salary_type)} min-h-11`}
                    >
                      <option value="" disabled>Select payment unit</option>
                      {PAYMENT_UNITS.map((unit) => (
                        <option key={unit.value} value={unit.value}>
                          {unit.label} — {unit.description}
                        </option>
                      ))}
                    </select>
                    <p id="payment-unit-help" className="mt-1.5 text-xs text-content-muted">
                      {PAYMENT_UNITS.find((unit) => unit.value === form.salary_type)?.example || "Choose how the worker will be paid."}
                    </p>
                    {shown.salary_type && (
                      <p id="field-error-salary_type" role="alert" className="mt-2 flex items-center gap-1 text-xs font-semibold text-status-danger">
                        <AlertCircle size={14} />{shown.salary_type}
                      </p>
                    )}
                  </div>

                  {!form.salary_type && (
                    <div className="rounded-xl border border-dashed border-line-strong bg-surface-muted p-3 text-xs text-content-secondary md:col-span-2">Choose a payment unit above to enter the salary amount.</div>
                  )}

                  {form.salary_type === "DAILY" && (
                    <Field
                      label="Amount per day (₹) *"
                      fieldName="daily_wage"
                      error={shown.daily_wage}
                      hint={`₹${formatNumber(SALARY_LIMITS.DAILY.min)} - ₹${formatNumber(SALARY_LIMITS.DAILY.max)}`}
                    >
                      <input
                        name="daily_wage"
                        type="number"
                        inputMode="numeric"
                        min={SALARY_LIMITS.DAILY.min}
                        max={SALARY_LIMITS.DAILY.max}
                        step="1"
                        value={form.daily_wage}
                        onChange={handleTextChange}
                        onKeyDown={blockNonIntegerKeys}
                        required
                        placeholder="Example: 800"
                        aria-invalid={Boolean(shown.daily_wage)}
                        aria-describedby={shown.daily_wage ? "field-error-daily_wage" : undefined}
                        className={inputClass(shown.daily_wage)}
                      />
                    </Field>
                  )}

                  {form.salary_type === "HOURLY" && (
                    <Field label="Amount per hour (₹) *" fieldName="hourly_wage" error={shown.hourly_wage}>
                      <input name="hourly_wage" type="number" inputMode="decimal" min="0.01" max="99999999.99" step="0.01" required value={form.hourly_wage} onChange={handleTextChange} placeholder="Example: 150.50" className={inputClass(shown.hourly_wage)} />
                    </Field>
                  )}
                  {isPaymentUnit(form.salary_type) && form.salary_type !== "DAILY" && form.salary_type !== "HOURLY" && (
                    <>
                      <Field
                        label={`Minimum salary (₹${form.salary_type === "MONTHLY" ? "/month" : form.salary_type === "YEARLY" ? "/year" : ""}) *`}
                        fieldName="minimum_salary"
                        error={shown.minimum_salary}
                      >
                        <input
                          name="minimum_salary"
                          type="number"
                          inputMode="numeric"
                          min={salaryBounds.min}
                          max={salaryBounds.max}
                          step="1"
                          value={form.minimum_salary}
                          onChange={handleTextChange}
                          onKeyDown={blockNonIntegerKeys}
                          required
                          placeholder="Example: 15000"
                          aria-invalid={Boolean(shown.minimum_salary)}
                          aria-describedby={shown.minimum_salary ? "field-error-minimum_salary" : undefined}
                          className={inputClass(shown.minimum_salary)}
                        />
                      </Field>

                      <Field
                        label={`Maximum salary (₹${form.salary_type === "MONTHLY" ? "/month" : form.salary_type === "YEARLY" ? "/year" : ""}) *`}
                        fieldName="maximum_salary"
                        error={shown.maximum_salary}
                      >
                        <input
                          name="maximum_salary"
                          type="number"
                          inputMode="numeric"
                          min={salaryBounds.min}
                          max={salaryBounds.max}
                          step="1"
                          value={form.maximum_salary}
                          onChange={handleTextChange}
                          onKeyDown={blockNonIntegerKeys}
                          required
                          placeholder="Example: 25000"
                          aria-invalid={Boolean(shown.maximum_salary)}
                          aria-describedby={shown.maximum_salary ? "field-error-maximum_salary" : undefined}
                          className={inputClass(shown.maximum_salary)}
                        />
                      </Field>
                    </>
                  )}

                  {isPaymentUnit(form.salary_type) && (
                    <div className="flex items-center gap-3 rounded-xl border border-orange-50 bg-orange-50 p-3 md:col-span-2" aria-live="polite">
                      <span className="rounded-lg bg-white p-2 text-orange-600"><IndianRupee size={20} /></span>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-orange-800">Salary preview for applicants</p>
                        <p className="mt-1 break-words text-base font-semibold text-content-primary">{salarySummary(form)}</p>
                        {(errors.daily_wage || errors.hourly_wage || errors.minimum_salary || errors.maximum_salary) && <p className="mt-1 text-xs text-content-secondary">Enter a valid amount to complete this section.</p>}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-line-default pt-3 md:col-span-2">
                    <h3 className="text-sm font-semibold text-content-primary">Candidate preferences</h3>
                    <p className="mt-1 text-xs text-content-muted">Specify your preferred age range and gender.</p>
                  </div>

                  <Field
                    label="Gender Preference"
                    fieldName="gender_preference"
                    error={shown.gender_preference}
                  >
                    <select
                      name="gender_preference"
                      value={form.gender_preference}
                      onChange={handleTextChange}
                      aria-invalid={Boolean(shown.gender_preference)}
                      aria-describedby={shown.gender_preference ? "field-error-gender_preference" : undefined}
                      className={inputClass(shown.gender_preference)}
                    >
                      <option value="ANY">All Gender</option>
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                    </select>
                  </Field>

                  <Field
                    label="Minimum Age *"
                    fieldName="minimum_age"
                    error={shown.minimum_age}
                    hint={`${LIMITS.ageMin} - ${LIMITS.ageMax}`}
                  >
                    <input
                      name="minimum_age"
                      type="number"
                      inputMode="numeric"
                      min={LIMITS.ageMin}
                      max={LIMITS.ageMax}
                      step="1"
                      value={form.minimum_age}
                      onChange={handleTextChange}
                      onKeyDown={blockNonIntegerKeys}
                      required
                      aria-invalid={Boolean(shown.minimum_age)}
                      aria-describedby={shown.minimum_age ? "field-error-minimum_age" : undefined}
                      className={inputClass(shown.minimum_age)}
                    />
                  </Field>

                  <Field
                    label="Maximum Age *"
                    fieldName="maximum_age"
                    error={shown.maximum_age}
                    hint={`${LIMITS.ageMin} - ${LIMITS.ageMax}`}
                  >
                    <input
                      name="maximum_age"
                      type="number"
                      inputMode="numeric"
                      min={form.minimum_age || String(LIMITS.ageMin)}
                      max={LIMITS.ageMax}
                      step="1"
                      value={form.maximum_age}
                      onChange={handleTextChange}
                      onKeyDown={blockNonIntegerKeys}
                      required
                      aria-invalid={Boolean(shown.maximum_age)}
                      aria-describedby={shown.maximum_age ? "field-error-maximum_age" : undefined}
                      className={inputClass(shown.maximum_age)}
                    />
                  </Field>
                </div>

                <ContinueButton onClick={() => continueToNextSection("step-salary")} />
              </FormSection>

              {/* LOCATION */}

              <FormSection
                id="step-location"
                icon={<MapPin size={16} />}
                title="Job Location"
                description="Enter your pincode and select a postal location. If no record exists, manual entry is available when permitted."
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Pincode *" fieldName="pincode" error={shown.pincode}>
                    <div className="space-y-1.5">
                      <div className="relative">
                        <input
                          name="pincode"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={form.pincode}
                          onChange={(event) =>
                            void handlePincodeChange(event)
                          }
                          required
                          placeholder="Example: 415501"
                          aria-invalid={Boolean(shown.pincode)}
                          aria-describedby={shown.pincode ? "field-error-pincode" : undefined}
                          className={inputClass(shown.pincode)}
                        />

                        {loadingPincode && (
                          <Loader2
                            size={16}
                            className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-orange-600"
                            aria-label="Looking up pincode"
                          />
                        )}
                      </div>

                      {pincodeComplete && !loadingPincode && !form.manual_location && villageOptions.length === 0 && (
                        <div className="space-y-2" role="status">
                          <p className="text-xs text-content-secondary">{pincodeLookupError || "Look up this pincode to find its postal locations."}</p>
                          <button type="button" disabled={submitting} onClick={() => void lookupPostalLocation(form.pincode)} className="inline-flex items-center gap-1.5 rounded-lg border border-orange-600 px-3 py-2 text-xs font-semibold text-orange-800 hover:bg-orange-50">
                            <RefreshCw size={13} /> Retry pincode lookup
                          </button>
                        </div>
                      )}
                    </div>
                  </Field>

                  {form.manual_location ? (<>
                    <div role="status" className="rounded-lg border border-orange-600 bg-orange-50 p-3 text-xs text-orange-800 md:col-span-2"><p className="font-semibold">Enter location manually</p><p className="mt-1">No official postal record was found for this pincode. Enter your state and district below.</p></div>
                    <Field label="State *" fieldName="manual_state" error={shown.manual_state}>
                      <input name="manual_state" placeholder="Enter state name" value={form.manual_state} onChange={handleTextChange} maxLength={150} required className={inputClass(shown.manual_state)} />
                    </Field>
                    <Field label="District *" fieldName="manual_district" error={shown.manual_district}>
                      <input name="manual_district" placeholder="Enter district name" value={form.manual_district} onChange={handleTextChange} maxLength={150} required className={inputClass(shown.manual_district)} />
                    </Field>
                  </>) : (<>
                  <Field label="State *" fieldName="state" error={shown.state}>
                    <input name="state" value={form.state} readOnly
                      placeholder={loadingPincode ? "Looking up state..." : "Select postal location first"}
                      className={`${inputClass(shown.state)} bg-surface-muted`} />
                  </Field>
                  <Field label="District *" fieldName="district" error={shown.district}>
                    <input name="district" value={form.district} readOnly
                      placeholder={loadingPincode ? "Looking up district..." : "Select postal location first"}
                      className={`${inputClass(shown.district)} bg-surface-muted`} />
                  </Field>

                  <Field label="Village/City *" fieldName="location" error={shown.location}>
                    <select
                      name="location"
                      value={form.location}
                      onChange={handleVillageChange}
                      required
                      disabled={villageOptions.length === 0 || loadingPincode}
                      aria-invalid={Boolean(shown.location)}
                      aria-describedby={shown.location ? "field-error-location" : undefined}
                      className={inputClass(shown.location)}
                    >
                      <option value="">
                        {!pincodeComplete
                          ? "Enter pincode first"
                          : loadingPincode
                            ? "Loading villages..."
                            : "Select village/City"}
                      </option>

                      {villageOptions.map((village) => (
                        <option key={village.id} value={village.id}>
                          {village.post_office}
                        </option>
                      ))}
                    </select>
                  </Field>
                  </>)}
                </div>

                <div className="mt-4">
                  <Field label="Full Address *" fieldName="address" error={shown.address}>
                    <textarea
                      name="address"
                      value={form.address}
                      onChange={handleTextChange}
                      maxLength={LIMITS.addressMax}
                      rows={2}
                      required
                      placeholder="Enter complete work location address."
                      aria-invalid={Boolean(shown.address)}
                      aria-describedby={shown.address ? "field-error-address" : undefined}
                      className={inputClass(shown.address)}
                    />
                  </Field>
                </div>

              
                {/* </div> */}
                <ContinueButton onClick={() => continueToNextSection("step-location")} />
              </FormSection>

              {/* WORKING TIME */}

              <FormSection
                id="step-schedule"
                icon={<Clock3 size={16} />}
                title="Working Schedule"
                description="Set working hours and application deadline."
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <Field label="Working Days" fieldName="working_days" error={shown.working_days}>
                      <input
                        name="working_days"
                        value={form.working_days}
                        onChange={handleTextChange}
                        maxLength={LIMITS.workingDaysMax}
                        placeholder="Example: Monday to Saturday"
                        aria-invalid={Boolean(shown.working_days)}
                        aria-describedby={shown.working_days ? "field-error-working_days" : undefined}
                        className={inputClass(shown.working_days)}
                      />
                    </Field>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {WORKING_DAY_SHORTCUTS.map((option) => (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={form.working_days === option}
                          onClick={() => applyWorkingDays(option)}
                          className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                            form.working_days === option
                              ? "border-orange-600 bg-orange-600 text-white"
                              : "border-line-default bg-white text-content-secondary hover:border-orange-600 hover:bg-orange-50"
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>

                  <Field label="Start Time *" fieldName="start_time" error={shown.start_time}>
                    <input
                      name="start_time"
                      type="time"
                      value={form.start_time}
                      onChange={handleTextChange}
                      required
                      aria-invalid={Boolean(shown.start_time)}
                      aria-describedby={shown.start_time ? "field-error-start_time" : undefined}
                      className={inputClass(shown.start_time)}
                    />
                  </Field>

                  <Field label="End Time *" fieldName="end_time" error={shown.end_time}>
                    <input
                      name="end_time"
                      type="time"
                      value={form.end_time}
                      onChange={handleTextChange}
                      required
                      aria-invalid={Boolean(shown.end_time)}
                      aria-describedby={shown.end_time ? "field-error-end_time" : undefined}
                      className={inputClass(shown.end_time)}
                    />
                  </Field>

                  <Field label="Job Start Date *" fieldName="job_start_date" error={shown.job_start_date}>
                    <input
                      name="job_start_date"
                      type="date"
                      min={minDate}
                      max={addDays(minDate, LIMITS.maxDaysAhead)}
                      value={form.job_start_date}
                      onChange={handleTextChange}
                      required
                      aria-invalid={Boolean(shown.job_start_date)}
                      aria-describedby={shown.job_start_date ? "field-error-job_start_date" : undefined}
                      className={inputClass(shown.job_start_date)}
                    />
                  </Field>

                  <Field label="Job End Date *" fieldName="job_end_date" error={shown.job_end_date}>
                    <input
                      name="job_end_date"
                      type="date"
                      min={form.job_start_date || minDate}
                      max={
                        isValidDateString(form.job_start_date)
                          ? addDays(form.job_start_date, LIMITS.maxJobSpanDays)
                          : undefined
                      }
                      value={form.job_end_date}
                      onChange={handleTextChange}
                      disabled={form.job_duration === "ONE_DAY"}
                      required
                      aria-invalid={Boolean(shown.job_end_date)}
                      aria-describedby={shown.job_end_date ? "field-error-job_end_date" : undefined}
                      className={inputClass(shown.job_end_date)}
                    />

                    {form.job_duration === "ONE_DAY" && (
                      <p className="mt-1 text-[11px] text-content-muted">
                        One-day jobs end on the start date.
                      </p>
                    )}
                  </Field>

                  <Field
                    label="Application Deadline *"
                    fieldName="application_deadline"
                    error={shown.application_deadline}
                  >
                    <input
                      name="application_deadline"
                      type="date"
                      min={minDate}
                      max={form.job_start_date || undefined}
                      value={form.application_deadline}
                      onChange={handleTextChange}
                      required
                      aria-invalid={Boolean(shown.application_deadline)}
                      aria-describedby={shown.application_deadline ? "field-error-application_deadline" : undefined}
                      className={inputClass(shown.application_deadline)}
                    />
                  </Field>
                </div>

                <ContinueButton onClick={() => continueToNextSection("step-schedule")} />
              </FormSection>

              {/* BENEFITS */}

              <FormSection
                id="step-benefits"
                icon={<CalendarDays size={16} />}
                title="Benefits"
                description="Select benefits included with this job."
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <CheckboxCard
                    name="food_provided"
                    label="Food Provided"
                    checked={form.food_provided}
                    onChange={handleCheckboxChange}
                  />

                  <CheckboxCard
                    name="accommodation_provided"
                    label="Accommodation"
                    checked={form.accommodation_provided}
                    onChange={handleCheckboxChange}
                  />

                  <CheckboxCard
                    name="transport_provided"
                    label="Transport"
                    checked={form.transport_provided}
                    onChange={handleCheckboxChange}
                  />
                </div>

                <div className="mt-4">
                  <Field
                    label="Other Benefits"
                    fieldName="other_benefits"
                    error={shown.other_benefits}
                    hint={`${form.other_benefits.length}/${LIMITS.otherBenefitsMax}`}
                  >
                    <textarea
                      name="other_benefits"
                      value={form.other_benefits}
                      onChange={handleTextChange}
                      maxLength={LIMITS.otherBenefitsMax}
                      rows={3}
                      placeholder="Example: Medical insurance, night shift allowance, uniform, incentives, weekly bonus."
                      aria-invalid={Boolean(shown.other_benefits)}
                      aria-describedby={
                        shown.other_benefits
                          ? "field-error-other_benefits"
                          : undefined
                      }
                      className={inputClass(shown.other_benefits)}
                    />
                  </Field>
                </div>

                <ContinueButton onClick={() => continueToNextSection("step-benefits")} />
              </FormSection>

              {/* APPLICATION REQUIREMENTS */}

              <FormSection
                id="step-application"
                icon={<FileText size={16} />}
                title="Application Requirements"
                description="Set what applicants need to provide."
              >
                <div className="mb-4">
                  <CheckboxCard name="external_apply" label="External Company Website" checked={form.external_apply} onChange={handleCheckboxChange} />
                  {form.external_apply && <div className="mt-3"><Field label="Company Careers URL *" fieldName="external_apply_url" error={shown.external_apply_url}><input name="external_apply_url" type="url" value={form.external_apply_url} onChange={handleTextChange} maxLength={500} required placeholder="https://company.com/careers" className={inputClass(shown.external_apply_url)} /></Field></div>}
                </div>
                {!form.external_apply && <><div className="max-w-xs">
                  <CheckboxCard
                    name="resume_required"
                    label="Resume Required"
                    checked={form.resume_required}
                    onChange={handleCheckboxChange}
                  />
                </div>
                <p className="mt-2.5 text-xs leading-5 text-content-muted">
                  When enabled, applicants must have a resume uploaded to
                  their profile before applying.
                </p></>}

                <ContinueButton onClick={() => continueToNextSection("step-application")} />
              </FormSection>

              {/* LISTING TYPE: NORMAL / FEATURED / URGENT */}

              <FormSection
                id="step-type"
                icon={<Star size={16} />}
                title="Listing Type"
                description="Choose how your job appears. Featured and urgent listings use credits from your plan."
              >
                <CreditsPanel
                  loading={creditsLoading}
                  error={creditsError}
                  credits={credits}
                  onRetry={() => void loadCredits()}
                />

                {eligibility && !creditsLoading && !creditsError && <div className="mt-3 rounded-lg border border-orange-600 bg-orange-50 p-3 text-xs text-orange-800">
                  <p>Available job posting credits: {eligibility.summary.jobs_remaining}</p>
                  <p>Maximum vacancies per job: {freeAvailable ? freePlan?.max_vacancies_per_job : eligibility.summary.max_vacancies_per_job}</p>
                  <p>{freeAvailable ? "Eligible for automatic free plan activation when posting an eligible job." : eligibility.free_plan_used ? "Free plan already used." : eligibility.summary.can_post_job ? "Active posting credits available." : "No free plan eligibility confirmed."}</p>
                </div>}
                <div
                  role="radiogroup"
                  aria-label="Listing type"
                  className="mt-3 grid gap-3 sm:grid-cols-3"
                >
                  <ListingTypeCard
                    value="NORMAL"
                    title="Normal"
                    description="A standard listing uses one job posting credit."
                    icon={<ListChecks size={18} />}
                    checked={form.listing_type === "NORMAL"}
                    disabled={false}
                    badge={freeAvailable ? "Free plan eligible" : "1 job credit"}
                    onChange={handleTextChange}
                  />

                  <ListingTypeCard
                    value="FEATURED"
                    title="Featured"
                    description="Highlighted so more workers notice your job."
                    icon={<Star size={18} />}
                    checked={form.listing_type === "FEATURED"}
                    disabled={!listingInfo.ready || listingInfo.featured <= 0}
                    badge={
                      creditsLoading
                        ? "Checking..."
                        : hasPlan
                          ? `${listingInfo.featured} left`
                          : "Plan needed"
                    }
                    note={
                      listingInfo.ready && hasPlan && listingInfo.featured <= 0
                        ? "No featured credits left"
                        : undefined
                    }
                    onChange={handleTextChange}
                  />

                  <ListingTypeCard
                    value="URGENT"
                    title="Urgent"
                    description="Marked with an Urgent tag for quick hiring."
                    icon={<Zap size={18} />}
                    checked={form.listing_type === "URGENT"}
                    disabled={!listingInfo.ready || listingInfo.urgent <= 0}
                    badge={
                      creditsLoading
                        ? "Checking..."
                        : hasPlan
                          ? `${listingInfo.urgent} left`
                          : "Plan needed"
                    }
                    note={
                      listingInfo.ready && hasPlan && listingInfo.urgent <= 0
                        ? "No urgent credits left"
                        : undefined
                    }
                    onChange={handleTextChange}
                  />
                </div>

                {shown.listing_type && (
                  <p
                    id="field-error-listing_type"
                    role="alert"
                    className="mt-2 flex items-start gap-1 text-[11px] font-medium text-status-danger"
                  >
                    <AlertCircle size={12} className="mt-0.5 shrink-0" />
                    <span>{shown.listing_type}</span>
                  </p>
                )}

                <p className="mt-3 text-[11px] leading-5 text-content-muted">
                  Each featured or urgent listing uses one credit from your
                  active plan, in addition to one job posting credit.
                </p>
              </FormSection>

              {/* REVIEW BEFORE SUBMIT */}

              <section
                aria-labelledby="review-heading"
                className="ui-card"
              >
                <h2
                  id="review-heading"
                  className="text-sm font-semibold text-content-primary sm:text-[15px]"
                >
                  Review before you submit
                </h2>

                <dl className="mt-3 grid gap-x-6 gap-y-2.5 text-xs sm:grid-cols-2">
                  <ReviewItem
                    label="Job title"
                    value={form.job_title.trim() || "Not added yet"}
                  />
                  <ReviewItem
                    label="Listing type"
                    value={LISTING_LABELS[form.listing_type]}
                  />
                  <ReviewItem
                    label="Duration"
                    value={DURATION_LABELS[form.job_duration] ?? "Not set"}
                  />
                  <ReviewItem label="Salary" value={salarySummary(form)} />
                  <ReviewItem
                    label="Vacancies"
                    value={form.number_of_vacancies || "Not added yet"}
                  />
                  <ReviewItem
                    label="Location"
                    value={
                      selectedVillage
                        ? `${selectedVillage.post_office}, ${form.pincode}`
                        : form.pincode || "Not added yet"
                    }
                  />
                  <ReviewItem
                    label="Starts on"
                    value={
                      form.job_start_date
                        ? formatShortDate(form.job_start_date)
                        : "Not set"
                    }
                  />
                  <ReviewItem
                    label="Apply by"
                    value={
                      form.application_deadline
                        ? formatShortDate(form.application_deadline)
                        : "Not set"
                    }
                  />
                </dl>

                {submitAttempted && stepsWithErrors.length > 0 && (
                  <div
                    role="alert"
                    className="mt-4 rounded-lg border border-status-danger-light bg-status-danger-light p-3"
                  >
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-status-danger">
                      <AlertCircle size={14} />
                      Please fix these sections:
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {stepsWithErrors.map((step) => (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => goToStep(step.id)}
                          className="rounded-full border border-status-danger-light bg-white px-3 py-1 text-[11px] font-semibold text-status-danger hover:bg-status-danger-light"
                        >
                          {step.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <div className="flex flex-col-reverse gap-2.5 pb-6 sm:flex-row sm:justify-end">
                <Link
                  to="/contractor/manage-jobs"
                  className="inline-flex items-center justify-center rounded-lg border border-line-strong bg-white px-5 py-2.5 text-[13px] font-semibold text-content-secondary transition hover:bg-surface-muted"
                >
                  View My Jobs
                </Link>

                <button
                  type="submit"
                  data-first-use-guide="action:post-job"
                  data-first-use-title="Post a job"
                  data-first-use-description="Submit this job for approval so workers can find and apply to it."
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 min-h-10 rounded-ui-button bg-orange-600 px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-orange-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Posting Job...
                    </>
                  ) : (
                    <>
                      <Send size={16} />
                      Submit for Approval
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </main>
  );
}

// ==========================================
// REUSABLE UI COMPONENTS
// ==========================================

function FormSection({
  id,
  icon,
  title,
  description,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="ui-card"
    >
      <div className="flex items-start gap-2.5 border-b border-line-default pb-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
          {icon}
        </span>

        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-content-primary sm:text-[15px]">
            {title}
          </h2>

          <p className="mt-0.5 text-xs leading-5 text-content-muted">
            {description}
          </p>
        </div>
      </div>

      <div className="mt-4">{children}</div>
    </section>
  );
}

function ContinueButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="mt-4 flex justify-end border-t border-line-default pt-3">
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center justify-center min-h-10 rounded-ui-button bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-orange-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
      >
        Continue to next section
      </button>
    </div>
  );
}

function Field({
  label,
  fieldName,
  error,
  hint,
  children,
}: {
  label: string;
  fieldName?: FormField;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span
        className={`mb-1 flex items-baseline justify-between gap-2 text-xs font-semibold ${
          error ? "text-status-danger" : "text-content-secondary"
        }`}
      >
        {label}

        {hint && (
          <span className="text-[11px] font-normal text-content-muted">{hint}</span>
        )}
      </span>

      {children}

      {error && (
        <p
          id={fieldName ? `field-error-${fieldName}` : undefined}
          role="alert"
          className="mt-1 flex items-start gap-1 text-[11px] font-medium text-status-danger"
        >
          <AlertCircle size={12} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </label>
  );
}

function CheckboxCard({
  name,
  label,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  checked: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 transition ${
        checked
          ? "border-orange-600 bg-orange-50"
          : "border-line-default bg-white hover:bg-surface-muted"
      }`}
    >
      <span className="text-[13px] font-medium text-content-secondary">{label}</span>

      <input
        name={name}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 accent-orange-600"
      />
    </label>
  );
}

/** One selectable card in the Listing Type section. */
function ListingTypeCard({
  value,
  title,
  description,
  icon,
  checked,
  disabled,
  badge,
  note,
  onChange,
}: {
  value: ListingType;
  title: string;
  description: string;
  icon: ReactNode;
  checked: boolean;
  disabled: boolean;
  badge: string;
  note?: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const style = LISTING_STYLES[value];

  return (
    <label
      className={`relative flex min-w-0 flex-col rounded-xl border p-3.5 transition focus-within:ring-2 focus-within:ring-orange-600 ${
        disabled
          ? "cursor-not-allowed border-line-default bg-surface-muted opacity-70"
          : checked
            ? `cursor-pointer ${style.active}`
            : "cursor-pointer border-line-default bg-white hover:border-orange-600 hover:bg-surface-muted"
      }`}
    >
      <input
        type="radio"
        name="listing_type"
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="sr-only"
      />

      <div className="flex items-start justify-between gap-2">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.icon}`}
        >
          {icon}
        </span>

        {checked && !disabled ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-600 text-white">
            <Check size={12} strokeWidth={3} />
          </span>
        ) : (
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-content-secondary ring-1 ring-inset ring-line-default">
            {badge}
          </span>
        )}
      </div>

      <p className="mt-2.5 text-[13px] font-semibold text-content-primary">{title}</p>

      <p className="mt-0.5 text-[11px] leading-4 text-content-muted">
        {description}
      </p>

      {checked && !disabled && (
        <p className="mt-2 text-[11px] font-semibold text-content-secondary">
          {badge}
        </p>
      )}

      {note && (
        <p className="mt-2 text-[11px] font-semibold text-status-danger">{note}</p>
      )}
    </label>
  );
}

/** Shows which plan the credits come from (or why none are available). */
function CreditsPanel({
  loading,
  error,
  credits,
  onRetry,
}: {
  loading: boolean;
  error: boolean;
  credits: PlanCredits | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-lg border border-line-default bg-surface-muted px-3 py-2.5 text-xs text-content-secondary"
      >
        <Loader2 size={14} className="animate-spin text-orange-600" />
        Checking your plan credits...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-warning-light bg-status-warning-light px-3 py-2.5 text-xs text-status-warning">
        <span className="flex items-start gap-2">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          We could not check your plan credits. Retry before posting.
        </span>

        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 font-semibold underline"
        >
          <RefreshCw size={12} />
          Try again
        </button>
      </div>
    );
  }

  if (!credits) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-orange-600 bg-orange-50 px-3 py-2.5 text-xs text-orange-800">
        <span className="flex items-start gap-2">
          <Info size={14} className="mt-0.5 shrink-0" />
          You do not have an active plan. Featured and urgent listings need a
          plan with credits.
        </span>

        <Link
          to="/plans?type=post-jobs"
          className="font-semibold text-orange-800 underline"
        >
          View plans
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-status-success-light bg-status-success-light px-3 py-2.5 text-xs text-status-success">
      <p className="font-semibold">
        {credits.planName}
        <span className="ml-2 font-normal text-status-success">
          Valid until {formatShortDate(credits.expiryDate)}
        </span>
      </p>

      <p className="mt-1 text-status-success">
        Featured credits: {credits.featuredLeft} of {credits.featuredTotal}{" "}
        left. Urgent credits: {credits.urgentLeft} of {credits.urgentTotal}{" "}
        left.
      </p>
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 border-b border-line-default pb-1.5">
      <dt className="shrink-0 text-content-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold text-content-primary">
        {value}
      </dd>
    </div>
  );
}