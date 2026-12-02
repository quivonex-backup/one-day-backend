import type { KeyboardEvent } from "react";

// ==========================================
// PATTERNS
// ==========================================

export const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

/** Characters allowed in each kind of field. Everything else is blocked. */
const ALLOWED_CHARS = {
  personName: "\\p{L}\\p{M}\\s.'-",
  label: "\\p{L}\\p{M}\\p{N}\\s&.'()-",
  skill: "\\p{L}\\p{M}\\p{N}\\s&.+#'()-",
  workingDays: "\\p{L}\\p{M}\\p{N}\\s,&-",
  address: "\\p{L}\\p{M}\\p{N}\\s,./#()&'-",
} as const;

export type CharSet = keyof typeof ALLOWED_CHARS;

export function charPattern(set: CharSet): RegExp {
  return new RegExp(`^[${ALLOWED_CHARS[set]}]+$`, "u");
}

/** Removes every character that is not allowed (used while typing / pasting). */
export function stripInvalidChars(value: string, set: CharSet): string {
  return value.replace(new RegExp(`[^${ALLOWED_CHARS[set]}]`, "gu"), "");
}

/** For long free text: only removes characters that could break HTML or code. */
export function stripUnsafeText(value: string): string {
  return value.replace(/[<>{}\[\]\\|^~`]/g, "");
}

/** Titles, company names, categories: letters, digits, spaces and & . ' ( ) - */
export const LABEL_PATTERN = charPattern("label");
/** Skills typed by the user (also allows + and # for "C++", "C#"). */
export const SKILL_PATTERN = charPattern("skill");
export const WORKING_DAYS_PATTERN = charPattern("workingDays");
export const ADDRESS_PATTERN = charPattern("address");

/** Person names: must start with a letter; digits and symbols are not allowed. */
export const PERSON_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u;

const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const URL_REGEX = /(https?:\/\/|www\.)\S+/i;
const PHONE_REGEX = /(?:\+?91)?[6-9]\d{9}/;
const REPEAT_REGEX = /(.)\1{7,}/u;

// ==========================================
// TEXT HELPERS
// ==========================================

export function normalizeSpaces(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function normalizeMultiline(value: string): string {
  return value.trim().replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n");
}

export function hasLetter(value: string): boolean {
  return /\p{L}/u.test(value);
}

export function hasContactInfo(value: string): boolean {
  const compact = value.replace(/[\s\-().]/g, "");

  return (
    EMAIL_REGEX.test(value) ||
    URL_REGEX.test(value) ||
    PHONE_REGEX.test(compact)
  );
}

export function formatNumber(value: number): string {
  return value.toLocaleString("en-IN");
}

export interface TextRule {
  label: string;
  required?: boolean;
  min?: number;
  max?: number;
  /** value must contain at least one letter (not only digits/symbols) */
  letter?: boolean;
  /** block phone numbers, emails and links */
  noContact?: boolean;
  pattern?: RegExp;
  patternMessage?: string;
}

/** Returns an error message, or "" when the value is valid. */
export function validateText(raw: string, rule: TextRule): string {
  const value = raw.trim();
  const { label } = rule;

  if (!value) return rule.required ? `${label} is required.` : "";

  if (rule.min !== undefined && value.length < rule.min) {
    return `${label} must be at least ${rule.min} characters.`;
  }

  if (rule.max !== undefined && value.length > rule.max) {
    return `${label} must be at most ${rule.max} characters.`;
  }

  if (rule.letter && !hasLetter(value)) {
    return `${label} must contain letters, not only numbers or symbols.`;
  }

  if (REPEAT_REGEX.test(value)) {
    return `${label} looks invalid. Please avoid repeated characters.`;
  }

  if (rule.pattern && !rule.pattern.test(value)) {
    return rule.patternMessage ?? `${label} contains unsupported characters.`;
  }

  if (rule.noContact && hasContactInfo(value)) {
    return `${label} cannot contain phone numbers, emails or links.`;
  }

  return "";
}

// ==========================================
// NUMBER HELPERS
// ==========================================

export interface NumberRule {
  label: string;
  required?: boolean;
  min?: number;
  max?: number;
}

/** Whole numbers only (no decimals, no exponent). Returns "" when valid. */
export function validateWholeNumber(raw: string, rule: NumberRule): string {
  const text = raw.trim();
  const { label } = rule;

  if (text === "") return rule.required ? `${label} is required.` : "";

  if (!/^\d+$/.test(text)) return `${label} must be a whole number.`;

  const value = Number(text);

  if (rule.min !== undefined && value < rule.min) {
    return `${label} must be at least ${formatNumber(rule.min)}.`;
  }

  if (rule.max !== undefined && value > rule.max) {
    return `${label} cannot be more than ${formatNumber(rule.max)}.`;
  }

  return "";
}

/** Stops e, E, +, -, . in <input type="number"> so only whole numbers can be typed. */
export function blockNonIntegerKeys(
  event: KeyboardEvent<HTMLInputElement>,
): void {
  if (["e", "E", "+", "-", "."].includes(event.key)) {
    event.preventDefault();
  }
}

// ==========================================
// DATE HELPERS (all in local time)
// ==========================================

export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00`);

  return !Number.isNaN(date.getTime()) && toLocalDateString(date) === value;
}

export function addDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + days);

  return toLocalDateString(date);
}

/** Full years between a YYYY-MM-DD date of birth and today. */
export function getAge(dateOfBirth: string): number {
  const birth = new Date(`${dateOfBirth}T00:00:00`);
  const today = new Date();

  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }

  return age;
}

/** YYYY-MM-DD for "today minus N years" (used for date-of-birth limits). */
export function yearsAgo(years: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);

  return toLocalDateString(date);
}


/* =========================================
   JOB POSTING + PROFILE VALIDATION RULES
========================================= */

export const JOB_TITLE_PATTERN =
  /^[\p{L}\p{M}\p{N}\s&.,'()/#:+-]+$/u;

// Supports titles such as:
// Python Developer, C++ Developer, C# Developer,
// UI/UX Designer, .NET Developer, Sales & Marketing.

export type FieldValidator = (value: string) => string;
export type ValidatorMap = Record<string, FieldValidator>;

const JOB_TITLE_RULE: TextRule = {
  label: "Job title",
  required: true,
  min: 3,
  max: 200,
  letter: true,
  noContact: true,
  pattern: JOB_TITLE_PATTERN,
  patternMessage:
    "Use a valid job title. Special characters such as @, !, < and > are not allowed.",
};

const DESCRIPTION_RULE: TextRule = {
  label: "Job description",
  required: true,
  min: 20,
  max: 5000,
  letter: true,
};

const NAME_RULE: TextRule = {
  label: "Full name",
  required: true,
  min: 2,
  max: 150,
  letter: true,
  pattern: PERSON_NAME_PATTERN,
  patternMessage:
    "Name can contain letters, spaces, apostrophes, periods and hyphens only.",
};

const COMPANY_RULE: TextRule = {
  label: "Company name",
  max: 150,
  letter: true,
  pattern: LABEL_PATTERN,
};

const ADDRESS_RULE: TextRule = {
  label: "Work address",
  required: true,
  min: 5,
  max: 1000,
  pattern: ADDRESS_PATTERN,
};

export const POST_JOB_VALIDATORS: ValidatorMap = {
  job_title: (value) =>
    validateText(value, JOB_TITLE_RULE),

  job_description: (value) =>
    validateText(value, DESCRIPTION_RULE),

  responsibilities: (value) =>
    validateText(value, {
      label: "Responsibilities",
      max: 3000,
      letter: true,
    }),

  requirements: (value) =>
    validateText(value, {
      label: "Requirements",
      max: 3000,
      letter: true,
    }),

  company_name: (value) =>
    validateText(value, COMPANY_RULE),

  company_address: (value) =>
    validateText(value, {
      label: "Company address",
      max: 1000,
      pattern: ADDRESS_PATTERN,
    }),

  address: (value) =>
    validateText(value, ADDRESS_RULE),

  working_days: (value) =>
    validateText(value, {
      label: "Working days",
      pattern: WORKING_DAYS_PATTERN,
    }),

  pincode: (value) => {
    if (!value) return "Pincode is required.";
    return PINCODE_REGEX.test(value)
      ? ""
      : "Enter a valid 6-digit Indian pincode.";
  },

  number_of_vacancies: (value) =>
    validateWholeNumber(value, {
      label: "Vacancies",
      required: true,
      min: 1,
    }),

  minimum_age: (value) =>
    validateWholeNumber(value, {
      label: "Minimum age",
      required: true,
      min: 18,
    }),

  maximum_age: (value) =>
    validateWholeNumber(value, {
      label: "Maximum age",
      required: true,
      min: 18,
    }),

  daily_wage: (value) =>
    validatePositiveAmount(value, "Daily wage"),

  minimum_salary: (value) =>
    validatePositiveAmount(value, "Minimum salary"),

  maximum_salary: (value) =>
    validatePositiveAmount(value, "Maximum salary"),
};

function validatePositiveAmount(
  value: string,
  label: string,
): string {
  if (!value.trim()) return `${label} is required.`;

  if (
    !/^\d+(?:\.\d{1,2})?$/.test(value) ||
    Number(value) <= 0
  ) {
    return `${label} must be a valid positive amount.`;
  }

  return "";
}

/* =========================================
   PROFILE VALIDATION
========================================= */

export const PROFILE_VALIDATORS: ValidatorMap = {
  full_name: (value) =>
    validateText(value, NAME_RULE),

  business_name: (value) =>
    validateText(value, COMPANY_RULE),

  address: (value) =>
    validateText(value, {
      label: "Address",
      max: 1000,
      pattern: ADDRESS_PATTERN,
    }),

  experience_years: (value) =>
    validateWholeNumber(value, {
      label: "Work experience",
      min: 0,
      max: 60,
    }),

  date_of_birth: (value) => {
    if (!value) return "";

    if (!isValidDateString(value)) {
      return "Enter a valid date of birth.";
    }

    if (value > toLocalDateString(new Date())) {
      return "Date of birth cannot be in the future.";
    }

    return "";
  },
};

/* =========================================
   IMMEDIATE FEEDBACK RULES

   Do not complain that a title is too short
   while the user is still typing it.
   Only detect clearly invalid characters.
========================================= */

function immediateTextRule(
  rule: TextRule,
): FieldValidator {
  return (value: string) =>
    validateText(value, {
      ...rule,
      required: false,
      min: undefined,
      letter: false,
    });
}

export const POST_JOB_IMMEDIATE_VALIDATORS: ValidatorMap = {
  job_title: immediateTextRule(JOB_TITLE_RULE),
  job_description: immediateTextRule(DESCRIPTION_RULE),
  responsibilities: immediateTextRule({
    label: "Responsibilities",
  }),
  requirements: immediateTextRule({
    label: "Requirements",
  }),
  company_name: immediateTextRule(COMPANY_RULE),
  company_address: immediateTextRule({
    label: "Company address",
    pattern: ADDRESS_PATTERN,
  }),
  address: immediateTextRule(ADDRESS_RULE),
  working_days: immediateTextRule({
    label: "Working days",
    pattern: WORKING_DAYS_PATTERN,
  }),
  pincode: (value) =>
    /\D/.test(value)
      ? "Pincode can contain digits only."
      : "",
  number_of_vacancies: (value) =>
    /[^\d]/.test(value)
      ? "Vacancies must be a whole number."
      : "",
  minimum_age: (value) =>
    /[^\d]/.test(value)
      ? "Enter whole years only."
      : "",
  maximum_age: (value) =>
    /[^\d]/.test(value)
      ? "Enter whole years only."
      : "",
};

export const PROFILE_IMMEDIATE_VALIDATORS: ValidatorMap = {
  full_name: immediateTextRule(NAME_RULE),
  business_name: immediateTextRule(COMPANY_RULE),
  address: immediateTextRule({
    label: "Address",
    pattern: ADDRESS_PATTERN,
  }),
  experience_years: (value) =>
    /\D/.test(value)
      ? "Experience must be a whole number."
      : "",
};
