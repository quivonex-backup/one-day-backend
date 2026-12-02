
import api from "./api";

import type {
  WorkExperience,
} from "./profileService";

// ==========================================
// APPLICATION TYPES
// ==========================================

export type ApplicationStatus =
  | "APPLIED"
  | "SHORTLISTED"
  | "REJECTED"
  | "HIRED"
  | "CANCELLED"
  | "COMPLETED"
  | "NO_SHOW";

export type ExpectedSalaryType =
  | ""
  | "HOURLY"
  | "DAILY"
  | "MONTHLY"
  | "YEARLY";

// ==========================================
// APPLICANT PROFILE
// ==========================================

export interface ApplicantProfile {
  full_name?: string | null;

  profile_picture?: string | null;
  introduction_video?: string | null;

  gender?: string | null;
  age?: number | null;

  district?: string | null;
  state?: string | null;

  skills?: string[];

  experience_years?: number | null;

  work_experiences?: WorkExperience[];

  expected_wage?: string | number | null;

  expected_wage_type?:
    | ""
    | "DAILY"
    | "MONTHLY";

  about?: string | null;

  // Retained for compatibility with older components.
  // The current backend does not expose private addresses.
  business_name?: string | null;
  address?: string | null;
  resume?: string | null;
}

// ==========================================
// CONTACT DETAILS
// ==========================================

export interface ApplicantContact {
  email?: string | null;
  mobile_number?: string | null;
}

// ==========================================
// APPLICATION RESPONSE
// ==========================================

export interface JobApplication {
  id: number;

  job: number;
  job_title?: string;

  job_status?: string;
  job_address?: string;
  job_district?: string;
  job_state?: string;
  job_start_date?: string;

  applicant: number;
  employee?: number | null;

  status: ApplicationStatus;

  cover_letter?: string;

  expected_salary?: string | number;

  expected_salary_type?: ExpectedSalaryType;

  employer_remark?: string;

  cancellation_reason?: string;

  no_show_reason?: string;

  resume?: string | null;

  applicant_profile?: ApplicantProfile | null;

  applicant_contact?: ApplicantContact | null;

  poster_name?: string | null;

  poster_contact?: ApplicantContact | null;

  applied_at?: string;
  updated_at?: string;

  is_active?: boolean;
}

// ==========================================
// REQUEST PAYLOADS
// ==========================================

export interface ApplyJobPayload {
  job: number;

  cover_letter?: string;

  expected_salary?: number | string;

  expected_salary_type?: ExpectedSalaryType;
}

export interface ApplicationActionResult {
  application_id: number;

  status: ApplicationStatus;

  cancellation_reason?: string;

  no_show_reason?: string;
}

interface ApiResponse<T> {
  success: boolean;

  message?: string;

  count?: number;

  data?: T;
}

// ==========================================
// VALIDATION CONSTANTS
// ==========================================

export const EXPECTED_SALARY_OPTIONS: {
  value: ExpectedSalaryType;
  label: string;
}[] = [
  { value: "", label: "Select payment unit" },
  { value: "HOURLY", label: "Hourly" },
  { value: "DAILY", label: "Daily" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "YEARLY", label: "Yearly" },
];

const ALLOWED_SALARY_TYPES: ExpectedSalaryType[] = [
  "",
  "HOURLY",
  "DAILY",
  "MONTHLY",
  "YEARLY",
];

export const MAX_CANCELLATION_REASON_LENGTH = 1000;

export const MIN_SHORTLISTED_REASON_LENGTH = 5;

export const MIN_NO_SHOW_REASON_LENGTH = 10;

export const MAX_NO_SHOW_REASON_LENGTH = 1000;

// ==========================================
// RESPONSE VALIDATION
// ==========================================

function readResponse<T>(
  response: ApiResponse<T>,
  fallbackMessage: string,
): T {
  if (
    !response.success ||
    response.data === undefined ||
    response.data === null
  ) {
    throw new Error(
      response.message || fallbackMessage,
    );
  }

  return response.data;
}

function validateId(
  id: number,
  label = "Application",
): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(
      `A valid ${label.toLowerCase()} ID is required.`,
    );
  }
}

// ==========================================
// APPLICATION PAYLOAD VALIDATION
// ==========================================

function prepareApplyPayload(
  payload: ApplyJobPayload,
): ApplyJobPayload {
  validateId(payload.job, "Job");

  const coverLetter =
    payload.cover_letter?.trim() ?? "";

  if (
    coverLetter &&
    coverLetter.length < 20
  ) {
    throw new Error(
      "Cover letter should contain at least 20 characters.",
    );
  }

  const salaryType =
    payload.expected_salary_type ?? "";

  if (
    !ALLOWED_SALARY_TYPES.includes(
      salaryType,
    )
  ) {
    throw new Error(
      "Select a valid expected payment unit.",
    );
  }

  const rawSalary = String(
    payload.expected_salary ?? "0",
  ).trim();

  const normalizedSalary =
    rawSalary === "" ? "0" : rawSalary;

  // Backend DecimalField:
  // max_digits=10, decimal_places=2.

  if (
    !/^\d{1,8}(?:\.\d{1,2})?$/.test(
      normalizedSalary,
    )
  ) {
    throw new Error(
      "Enter a valid payment amount with up to 2 decimal places.",
    );
  }

  const salary = Number(normalizedSalary);

  if (
    !Number.isFinite(salary) ||
    salary < 0 ||
    salary > 99999999.99
  ) {
    throw new Error(
      "Enter a valid non-negative payment amount.",
    );
  }

  if (salaryType && salary <= 0) {
    throw new Error(
      "Enter a positive expected charge when choosing a payment unit.",
    );
  }

  return {
    job: payload.job,

    cover_letter: coverLetter,

    expected_salary: normalizedSalary,

    expected_salary_type: salaryType,
  };
}

// ==========================================
// CANCELLATION VALIDATION
// ==========================================

export function validateCancellationReason(
  reason: string,
  status?: ApplicationStatus,
): string | null {
  const value = reason.trim();

  if (
    status &&
    status !== "APPLIED" &&
    status !== "SHORTLISTED"
  ) {
    return "Only applied or shortlisted applications can be cancelled.";
  }

  if (
    value.length >
    MAX_CANCELLATION_REASON_LENGTH
  ) {
    return "Cancellation reason cannot exceed 1000 characters.";
  }

  if (
    status === "SHORTLISTED" &&
    value.length <
      MIN_SHORTLISTED_REASON_LENGTH
  ) {
    return "Please provide a cancellation reason of at least 5 characters.";
  }

  return null;
}

// ==========================================
// NO-SHOW VALIDATION
// ==========================================

export function validateNoShowReason(
  reason: string,
): string | null {
  const value = reason.trim();

  if (
    value.length <
      MIN_NO_SHOW_REASON_LENGTH ||
    value.length >
      MAX_NO_SHOW_REASON_LENGTH
  ) {
    return "Provide a no-show reason between 10 and 1000 characters.";
  }

  return null;
}

// ==========================================
// STATUS HELPERS
// ==========================================

export function canCancelApplication(
  status: ApplicationStatus,
): boolean {
  return (
    status === "APPLIED" ||
    status === "SHORTLISTED"
  );
}

export function canShortlistApplicant(
  status: ApplicationStatus,
): boolean {
  return status === "APPLIED";
}

export function canRejectApplicant(
  status: ApplicationStatus,
): boolean {
  return (
    status === "APPLIED" ||
    status === "SHORTLISTED"
  );
}

export function canHireApplicant(
  status: ApplicationStatus,
): boolean {
  return status === "SHORTLISTED";
}

export function canCompleteApplication(
  status: ApplicationStatus,
): boolean {
  return status === "HIRED";
}

export function canMarkApplicantNoShow(
  status: ApplicationStatus,
  jobStartDate?: string | null,
): boolean {
  if (status !== "HIRED") {
    return false;
  }

  if (!jobStartDate) {
    return false;
  }

  const dateValue =
    jobStartDate.slice(0, 10);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(
      dateValue,
    )
  ) {
    return false;
  }

  const startDate = new Date(
    `${dateValue}T00:00:00`,
  );

  if (
    Number.isNaN(startDate.getTime())
  ) {
    return false;
  }

  const today = new Date();

  today.setHours(0, 0, 0, 0);

  return startDate <= today;
}

export function canViewApplicantContact(
  status: ApplicationStatus,
): boolean {
  return (
    status === "HIRED" ||
    status === "COMPLETED"
  );
}

export function canReviewApplication(
  status: ApplicationStatus,
  isEmployer: boolean,
): boolean {
  if (status === "COMPLETED") {
    return true;
  }

  return (
    isEmployer &&
    status === "NO_SHOW"
  );
}

// ==========================================
// DISPLAY HELPERS
// ==========================================

export function getApplicationStatusLabel(
  status: ApplicationStatus,
): string {
  const labels: Record<
    ApplicationStatus,
    string
  > = {
    APPLIED: "Applied",
    SHORTLISTED: "Shortlisted",
    REJECTED: "Rejected",
    HIRED: "Hired",
    CANCELLED: "Cancelled",
    COMPLETED: "Completed",
    NO_SHOW: "No Show",
  };

  return labels[status] || status;
}

export function formatExpectedSalary(
  amount?: string | number | null,
  salaryType?: ExpectedSalaryType | null,
): string {
  const value = Number(amount ?? 0);

  if (
    !Number.isFinite(value) ||
    value <= 0
  ) {
    return "Not specified";
  }

  const formattedAmount =
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(value);

  const labels: Record<
    ExpectedSalaryType,
    string
  > = {
    "": "",
    HOURLY: "per hour",
    DAILY: "per day",
    MONTHLY: "per month",
    YEARLY: "per year",
  };

  const period =
    labels[salaryType ?? ""] || "";

  return period
    ? `${formattedAmount} ${period}`
    : formattedAmount;
}

// ==========================================
// SHARED EMPLOYER ACTION
// ==========================================

async function runEmployerAction(
  applicationId: number,
  action:
    | "shortlist"
    | "reject"
    | "hire"
    | "complete"
    | "no-show",
  payload: Record<string, unknown> = {},
): Promise<ApplicationActionResult> {
  validateId(applicationId);

  const response = await api.post<
    ApiResponse<ApplicationActionResult>
  >(
    `/applications/${action}/${applicationId}/`,
    payload,
  );

  return readResponse(
    response.data,
    "Unable to update the application.",
  );
}

// ==========================================
// APPLICATION SERVICE
// ==========================================

export const applicationsService = {
  // ========================================
  // APPLY FOR A JOB
  // POST /applications/apply/
  // ========================================

  async applyForJob(
    payload: ApplyJobPayload,
  ): Promise<JobApplication> {
    const requestBody =
      prepareApplyPayload(payload);

    const response = await api.post<
      ApiResponse<JobApplication>
    >(
      "/applications/apply/",
      requestBody,
    );

    return readResponse(
      response.data,
      "Unable to apply for this job.",
    );
  },

  // ========================================
  // MY APPLICATIONS
  // POST /applications/my-applications/
  // ========================================

  async getMyApplications():
    Promise<JobApplication[]> {
    const response = await api.post<
      ApiResponse<JobApplication[]>
    >(
      "/applications/my-applications/",
      {},
    );

    const applications = readResponse(
      response.data,
      "Unable to load your applications.",
    );

    if (!Array.isArray(applications)) {
      throw new Error(
        "Invalid applications response.",
      );
    }

    return applications;
  },

  // ========================================
  // APPLICATION DETAILS
  // POST /applications/details/
  // ========================================

  async getApplicationDetails(
    applicationId: number,
  ): Promise<JobApplication> {
    validateId(applicationId);

    const response = await api.post<
      ApiResponse<JobApplication>
    >(
      "/applications/details/",
      {
        application_id: applicationId,
      },
    );

    return readResponse(
      response.data,
      "Unable to load application details.",
    );
  },

  // ========================================
  // GET JOB APPLICANTS
  // POST /applications/applicants/
  // ========================================

  async getJobApplicants(
    jobId: number,
  ): Promise<JobApplication[]> {
    validateId(jobId, "Job");

    const response = await api.post<
      ApiResponse<JobApplication[]>
    >(
      "/applications/applicants/",
      {
        job_id: jobId,
      },
    );

    const applicants = readResponse(
      response.data,
      "Unable to load job applicants.",
    );

    if (!Array.isArray(applicants)) {
      throw new Error(
        "Invalid applicants response.",
      );
    }

    return applicants;
  },

  // ========================================
  // GET APPLICANT DETAILS
  // POST /applications/applicant-details/
  // ========================================

  async getApplicantDetails(
    applicationId: number,
  ): Promise<JobApplication> {
    validateId(applicationId);

    const response = await api.post<
      ApiResponse<JobApplication>
    >(
      "/applications/applicant-details/",
      {
        application_id: applicationId,
      },
    );

    return readResponse(
      response.data,
      "Unable to load applicant details.",
    );
  },

  // ========================================
  // CANCEL APPLICATION
  // POST /applications/cancel/{id}/
  // ========================================

  // Existing calls with only applicationId remain valid.
  // A shortlisted application requires a reason.

  async cancelApplication(
    applicationId: number,
    reason = "",
    currentStatus?: ApplicationStatus,
  ): Promise<string> {
    validateId(applicationId);

    const validationError =
      validateCancellationReason(
        reason,
        currentStatus,
      );

    if (validationError) {
      throw new Error(validationError);
    }

    const response = await api.post<
      ApiResponse<ApplicationActionResult>
    >(
      `/applications/cancel/${applicationId}/`,
      {
        reason: reason.trim(),
      },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to cancel application.",
      );
    }

    return (
      response.data.message ||
      "Application cancelled successfully."
    );
  },

  // ========================================
  // SHORTLIST APPLICANT
  // POST /applications/shortlist/{id}/
  // ========================================

  async shortlistApplicant(
    applicationId: number,
  ): Promise<ApplicationActionResult> {
    return runEmployerAction(
      applicationId,
      "shortlist",
    );
  },

  // ========================================
  // REJECT APPLICANT
  // POST /applications/reject/{id}/
  // ========================================

  async rejectApplicant(
    applicationId: number,
  ): Promise<ApplicationActionResult> {
    return runEmployerAction(
      applicationId,
      "reject",
    );
  },

  // ========================================
  // HIRE APPLICANT
  // POST /applications/hire/{id}/
  // ========================================

  async hireApplicant(
    applicationId: number,
  ): Promise<ApplicationActionResult> {
    return runEmployerAction(
      applicationId,
      "hire",
    );
  },

  // ========================================
  // COMPLETE APPLICATION
  // POST /applications/complete/{id}/
  // ========================================

  async completeApplication(
    applicationId: number,
  ): Promise<ApplicationActionResult> {
    return runEmployerAction(
      applicationId,
      "complete",
    );
  },

  // ========================================
  // MARK APPLICANT AS NO-SHOW
  // POST /applications/no-show/{id}/
  // ========================================

  async markApplicantNoShow(
    applicationId: number,
    reason: string,
  ): Promise<ApplicationActionResult> {
    validateId(applicationId);

    const validationError =
      validateNoShowReason(reason);

    if (validationError) {
      throw new Error(validationError);
    }

    return runEmployerAction(
      applicationId,
      "no-show",
      {
        reason: reason.trim(),
      },
    );
  },
};

export default applicationsService;
