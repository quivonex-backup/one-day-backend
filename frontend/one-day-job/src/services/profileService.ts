
import api from "./api";

// ==========================================
// SHARED ACCOUNT PROFILE TYPES
// ==========================================

export type Gender = "" | "MALE" | "FEMALE" | "OTHER";

export type ExpectedWageType = "" | "DAILY" | "MONTHLY";

export interface PostalLocation {
  id: number;
  pincode: string;
  post_office: string;
  district_name: string;
  state_name: string;
  office_type?: string;
  delivery_status?: string;
}

export interface WorkExperience {
  id: number;
  company_name: string;
  job_title: string;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface WorkExperiencePayload {
  company_name: string;
  job_title: string;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  description?: string;
}

export interface ManualLocationPayload {
  postal_location_id?: number | null;
  manual_location?: boolean;
  manual_pincode?: string;
  manual_district?: string;
  manual_state?: string;
}

export interface UserProfile {
  full_name: string;
  profile_picture: string | null;
  resume: string | null;
  introduction_video?: string | null;

  gender: Gender;
  date_of_birth: string | null;

  address?: string | null;
  business_name?: string | null;
  about?: string | null;

  // Location details returned by the backend.
  state?: string | null;
  city?: string | null;
  pincode?: string | null;
  postal_location?: PostalLocation | null;

  // Work details.
  skills?: number[];
  experience_years?: number | null;
  work_experiences?: WorkExperience[];

  expected_wage?: string | number | null;
  expected_wage_type?: ExpectedWageType;

  // Read-only account details.
  email: string | null;
  mobile_number: string | null;
  is_admin: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

export interface ProfileResponse
  extends ApiResponse<UserProfile> {}

export interface UpdateProfilePayload
  extends ManualLocationPayload {
  full_name: string;
  gender: Gender;
  date_of_birth: string | null;

  address?: string;
  business_name?: string;
  about?: string;

  experience_years?: number | null;
  expected_wage?: number | string | null;
  expected_wage_type?: ExpectedWageType;

  profile_picture?: File | null;
  introduction_video?: File | null;
  resume?: File | null;
}

export interface BusinessProfilePayload {
  business_name?: string;
  address?: string;
}

export interface UpdateSkillsPayload {
  skills: number[];
}

export interface PincodeLookupResponse {
  options: PostalLocation[];
  manual_entry_allowed: boolean;
  requires_selection: boolean;
  message?: string;
}

interface BackendPincodeResponse
  extends ApiResponse<PostalLocation[]> {
  manual_entry_allowed?: boolean;
  requires_selection?: boolean;
}

// ==========================================
// FILE VALIDATION CONSTANTS
// ==========================================

export const MAX_INTRODUCTION_VIDEO_SIZE =
  20 * 1024 * 1024;

export const MAX_RESUME_SIZE =
  5 * 1024 * 1024;

const ALLOWED_VIDEO_EXTENSIONS = [
  "mp4",
  "webm",
];

const ALLOWED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
];

const ALLOWED_RESUME_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
];

// ==========================================
// RESPONSE VALIDATION
// ==========================================

function readResponse<T>(
  response: ApiResponse<T>,
  fallbackMessage: string,
): T {
  if (!response.success) {
    throw new Error(
      response.message || fallbackMessage,
    );
  }

  return response.data;
}

function getExtension(file: File): string {
  return (
    file.name.split(".").pop()?.toLowerCase() || ""
  );
}

// ==========================================
// INTRODUCTION VIDEO VALIDATION
// ==========================================

export function validateIntroductionVideo(
  file: File,
): string | null {
  const extension = getExtension(file);

  if (
    !ALLOWED_VIDEO_EXTENSIONS.includes(extension)
  ) {
    return "Introduction video must be MP4 or WebM.";
  }

  if (
    file.type &&
    file.type !== "application/octet-stream" &&
    !ALLOWED_VIDEO_TYPES.includes(file.type)
  ) {
    return "Select a valid MP4 or WebM video.";
  }

  if (file.size <= 0) {
    return "The selected video is empty.";
  }

  if (file.size > MAX_INTRODUCTION_VIDEO_SIZE) {
    return "Introduction video cannot exceed 20 MB.";
  }

  return null;
}

// ==========================================
// RESUME VALIDATION
// ==========================================

export function validateResume(
  file: File,
): string | null {
  const extension = getExtension(file);

  if (
    !ALLOWED_RESUME_EXTENSIONS.includes(extension)
  ) {
    return "Upload a PDF, DOC or DOCX resume only.";
  }

  if (file.size <= 0) {
    return "The selected resume is empty.";
  }

  if (file.size > MAX_RESUME_SIZE) {
    return "Resume file size must not exceed 5 MB.";
  }

  return null;
}

// ==========================================
// DATE VALIDATION
// ==========================================

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function getToday(): string {
  const date = new Date();

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1,
  ).padStart(2, "0");

  const day = String(
    date.getDate(),
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// ==========================================
// WORK EXPERIENCE VALIDATION
// ==========================================

export function validateWorkExperience(
  payload: WorkExperiencePayload,
): Record<string, string> {
  const errors: Record<string, string> = {};

  const companyName =
    payload.company_name.trim();

  const jobTitle =
    payload.job_title.trim();

  if (
    companyName.length < 2 ||
    companyName.length > 200
  ) {
    errors.company_name =
      "Company name must contain 2–200 characters.";
  }

  if (
    jobTitle.length < 2 ||
    jobTitle.length > 150
  ) {
    errors.job_title =
      "Job title must contain 2–150 characters.";
  }

  if (!isValidDate(payload.start_date)) {
    errors.start_date =
      "Select a valid start date.";
  } else if (payload.start_date > getToday()) {
    errors.start_date =
      "Start date cannot be in the future.";
  }

  if (payload.is_current) {
    if (payload.end_date) {
      errors.end_date =
        "Current employment cannot have an end date.";
    }
  } else if (!payload.end_date) {
    errors.end_date =
      "End date is required for past employment.";
  } else if (!isValidDate(payload.end_date)) {
    errors.end_date =
      "Select a valid end date.";
  } else if (
    !errors.start_date &&
    payload.end_date < payload.start_date
  ) {
    errors.end_date =
      "End date cannot precede start date.";
  }

  if (
    (payload.description ?? "").trim().length > 2000
  ) {
    errors.description =
      "Description cannot exceed 2000 characters.";
  }

  return errors;
}

function prepareWorkExperience(
  payload: WorkExperiencePayload,
): WorkExperiencePayload {
  const prepared: WorkExperiencePayload = {
    company_name: payload.company_name.trim(),
    job_title: payload.job_title.trim(),
    start_date: payload.start_date,

    end_date: payload.is_current
      ? null
      : payload.end_date,

    is_current: payload.is_current,

    description:
      payload.description?.trim() ?? "",
  };

  const errors =
    validateWorkExperience(prepared);

  const firstError =
    Object.values(errors)[0];

  if (firstError) {
    throw new Error(firstError);
  }

  return prepared;
}

function validateExperienceId(id: number): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(
      "A valid work experience ID is required.",
    );
  }
}

// ==========================================
// MANUAL LOCATION VALIDATION
// ==========================================

function prepareLocation(
  payload: ManualLocationPayload,
): ManualLocationPayload {
  if (payload.manual_location === true) {
    const pincode =
      payload.manual_pincode?.trim() ?? "";

    const district =
      payload.manual_district?.trim() ?? "";

    const state =
      payload.manual_state?.trim() ?? "";

    if (!/^\d{6}$/.test(pincode)) {
      throw new Error(
        "Enter a valid 6-digit pincode.",
      );
    }

    if (
      district.length < 2 ||
      district.length > 100
    ) {
      throw new Error(
        "District must contain 2–100 characters.",
      );
    }

    if (
      state.length < 2 ||
      state.length > 100
    ) {
      throw new Error(
        "State must contain 2–100 characters.",
      );
    }

    return {
      postal_location_id: null,
      manual_location: true,
      manual_pincode: pincode,
      manual_district: district,
      manual_state: state,
    };
  }

  if (payload.postal_location_id !== undefined) {
    const id = payload.postal_location_id;

    if (
      id !== null &&
      (!Number.isInteger(id) || id <= 0)
    ) {
      throw new Error(
        "Select a valid postal location.",
      );
    }

    return {
      postal_location_id: id,
      manual_location: false,
    };
  }

  return {};
}

// ==========================================
// PROFILE REQUEST BUILDER
// ==========================================

function buildProfileRequest(
  payload: UpdateProfilePayload,
): FormData | Record<string, unknown> {
  const fullName = payload.full_name.trim();

  if (!fullName) {
    throw new Error("Full name is required.");
  }

  if (payload.introduction_video) {
    const error = validateIntroductionVideo(
      payload.introduction_video,
    );

    if (error) {
      throw new Error(error);
    }
  }

  if (payload.resume) {
    const error = validateResume(payload.resume);

    if (error) {
      throw new Error(error);
    }
  }

  const location = prepareLocation(payload);

  const fields: Record<string, unknown> = {
    full_name: fullName,
    gender: payload.gender,
    date_of_birth: payload.date_of_birth,
    ...location,
  };

  // Only update optional fields supplied by the caller.
  // This prevents clearing unrelated saved profile data.

  if (payload.address !== undefined) {
    fields.address = payload.address;
  }

  if (payload.business_name !== undefined) {
    fields.business_name =
      payload.business_name;
  }

  if (payload.about !== undefined) {
    fields.about = payload.about;
  }

  if (payload.experience_years !== undefined) {
    fields.experience_years =
      payload.experience_years;
  }

  if (payload.expected_wage !== undefined) {
    fields.expected_wage =
      payload.expected_wage;
  }

  if (payload.expected_wage_type !== undefined) {
    fields.expected_wage_type =
      payload.expected_wage_type;
  }

  const hasFiles = Boolean(
    payload.profile_picture ||
      payload.introduction_video ||
      payload.resume,
  );

  if (!hasFiles) {
    return fields;
  }

  const formData = new FormData();

  Object.entries(fields).forEach(
    ([key, value]) => {
      if (value === undefined) return;

      formData.append(
        key,
        value === null ? "" : String(value),
      );
    },
  );

  if (payload.profile_picture) {
    formData.append(
      "profile_picture",
      payload.profile_picture,
    );
  }

  if (payload.introduction_video) {
    formData.append(
      "introduction_video",
      payload.introduction_video,
    );
  }

  if (payload.resume) {
    formData.append(
      "resume",
      payload.resume,
    );
  }

  return formData;
}

// ==========================================
// PROFILE API SERVICE
// ==========================================

// api.ts automatically attaches the JWT access token.
// Do not add duplicate Authorization headers.

export const profileService = {
  // ========================================
  // GET PROFILE
  // POST /accounts/profile/
  // ========================================

  async getProfile(): Promise<UserProfile> {
    const response =
      await api.post<ProfileResponse>(
        "/accounts/profile/",
        {},
      );

    return readResponse(
      response.data,
      "Unable to load profile.",
    );
  },

  // ========================================
  // UPDATE PROFILE
  // POST /accounts/update-profile/
  // ========================================

  async updateProfile(
    payload: UpdateProfilePayload,
  ): Promise<UserProfile> {
    const requestBody =
      buildProfileRequest(payload);

    const response =
      await api.post<ProfileResponse>(
        "/accounts/update-profile/",
        requestBody,
        {
          timeout: payload.introduction_video
            ? 120000
            : 30000,
        },
      );

    return readResponse(
      response.data,
      "Unable to update profile.",
    );
  },

  // ========================================
  // UPLOAD RESUME
  // ========================================

  async uploadResume(
    file: File,
  ): Promise<UserProfile> {
    const validationError =
      validateResume(file);

    if (validationError) {
      throw new Error(validationError);
    }

    const formData = new FormData();

    formData.append("resume", file);

    const response =
      await api.post<ProfileResponse>(
        "/accounts/update-profile/",
        formData,
        { timeout: 30000 },
      );

    return readResponse(
      response.data,
      "Unable to upload your resume.",
    );
  },

  // ========================================
  // UPLOAD INTRODUCTION VIDEO
  // ========================================

  async uploadIntroductionVideo(
    file: File,
    onProgress?: (percentage: number) => void,
  ): Promise<UserProfile> {
    const validationError =
      validateIntroductionVideo(file);

    if (validationError) {
      throw new Error(validationError);
    }

    const formData = new FormData();

    formData.append(
      "introduction_video",
      file,
    );

    const response =
      await api.post<ProfileResponse>(
        "/accounts/update-profile/",
        formData,
        {
          timeout: 120000,

          onUploadProgress: (event) => {
            if (!event.total) return;

            const percentage = Math.min(
              100,
              Math.round(
                (event.loaded / event.total) * 100,
              ),
            );

            onProgress?.(percentage);
          },
        },
      );

    return readResponse(
      response.data,
      "Unable to upload introduction video.",
    );
  },

  // ========================================
  // REMOVE INTRODUCTION VIDEO
  // ========================================

  async removeIntroductionVideo():
    Promise<UserProfile> {
    const response =
      await api.post<ProfileResponse>(
        "/accounts/update-profile/",
        {
          introduction_video: null,
        },
      );

    return readResponse(
      response.data,
      "Unable to remove introduction video.",
    );
  },

  // ========================================
  // UPDATE BUSINESS DETAILS
  // ========================================

  async updateBusinessDetails(
    payload: BusinessProfilePayload,
  ): Promise<UserProfile> {
    const response =
      await api.post<ProfileResponse>(
        "/accounts/update-profile/",
        payload,
      );

    return readResponse(
      response.data,
      "Unable to update company details.",
    );
  },

  // ========================================
  // UPDATE SKILLS
  // ========================================

  async updateSkills(
    payload: UpdateSkillsPayload,
  ): Promise<UserProfile> {
    if (
      !Array.isArray(payload.skills) ||
      payload.skills.some(
        (id) =>
          !Number.isInteger(id) || id <= 0,
      )
    ) {
      throw new Error(
        "Select valid skills before saving.",
      );
    }

    const response =
      await api.post<ProfileResponse>(
        "/accounts/update-profile/",
        {
          skills: payload.skills,
        },
      );

    return readResponse(
      response.data,
      "Unable to update your skills.",
    );
  },

  // ========================================
  // LOOKUP PINCODE
  // POST /common/location/lookup-by-pincode/
  // ========================================

  async lookupPincode(
    pincode: string,
  ): Promise<PincodeLookupResponse> {
    const value = pincode.trim();

    if (!/^\d{6}$/.test(value)) {
      throw new Error(
        "Enter a valid 6-digit pincode.",
      );
    }

    try {
      const response =
        await api.post<BackendPincodeResponse>(
          "/common/location/lookup-by-pincode/",
          { pincode: value },
        );

      const data = response.data;

      const options = Array.isArray(data.data)
        ? data.data
        : [];

      if (
        !data.success &&
        !(
          data.manual_entry_allowed === true &&
          Array.isArray(data.data) &&
          options.length === 0
        )
      ) {
        throw new Error(
          data.message ||
            "Unable to fetch pincode details.",
        );
      }

      return {
        options,

        manual_entry_allowed:
          data.manual_entry_allowed === true &&
          Array.isArray(data.data) &&
          options.length === 0,

        requires_selection:
          data.requires_selection === true ||
          options.length > 1,

        message: data.message,
      };
    } catch (error: unknown) {
      const apiError = error as {
        response?: {
          status?: number;
          data?: BackendPincodeResponse;
        };
      };

      const response = apiError.response;
      const data = response?.data;

      // Only the explicit backend no-records response
      // may enable manual location entry.

      if (
        response?.status === 404 &&
        data?.manual_entry_allowed === true &&
        Array.isArray(data.data) &&
        data.data.length === 0
      ) {
        return {
          options: [],
          manual_entry_allowed: true,
          requires_selection: false,
          message: data.message,
        };
      }

      throw error;
    }
  },

  // ========================================
  // UPDATE PROFILE LOCATION
  // ========================================

  async updateLocation(
    payload: ManualLocationPayload,
  ): Promise<UserProfile> {
    const requestBody =
      prepareLocation(payload);

    if (Object.keys(requestBody).length === 0) {
      throw new Error(
        "Select or enter a valid location.",
      );
    }

    const response =
      await api.post<ProfileResponse>(
        "/accounts/update-profile/",
        requestBody,
      );

    return readResponse(
      response.data,
      "Unable to update profile location.",
    );
  },

  // ========================================
  // LIST WORK EXPERIENCE
  // ========================================

  async getWorkExperiences():
    Promise<WorkExperience[]> {
    const response = await api.post<
      ApiResponse<WorkExperience[]>
    >(
      "/accounts/work-experience/list/",
      {},
    );

    const experiences = readResponse(
      response.data,
      "Unable to load work experience.",
    );

    if (!Array.isArray(experiences)) {
      throw new Error(
        "Invalid work experience response.",
      );
    }

    return experiences;
  },

  // ========================================
  // CREATE WORK EXPERIENCE
  // ========================================

  async createWorkExperience(
    payload: WorkExperiencePayload,
  ): Promise<WorkExperience> {
    const requestBody =
      prepareWorkExperience(payload);

    const response = await api.post<
      ApiResponse<WorkExperience>
    >(
      "/accounts/work-experience/create/",
      requestBody,
    );

    return readResponse(
      response.data,
      "Unable to add work experience.",
    );
  },

  // ========================================
  // UPDATE WORK EXPERIENCE
  // ========================================

  async updateWorkExperience(
    id: number,
    payload: WorkExperiencePayload,
  ): Promise<WorkExperience> {
    validateExperienceId(id);

    const requestBody =
      prepareWorkExperience(payload);

    const response = await api.post<
      ApiResponse<WorkExperience>
    >(
      "/accounts/work-experience/update/",
      {
        id,
        ...requestBody,
      },
    );

    return readResponse(
      response.data,
      "Unable to update work experience.",
    );
  },

  // ========================================
  // DELETE WORK EXPERIENCE
  // ========================================

  async deleteWorkExperience(
    id: number,
  ): Promise<void> {
    validateExperienceId(id);

    const response = await api.post<{
      success: boolean;
      message?: string;
    }>(
      "/accounts/work-experience/delete/",
      { id },
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to delete work experience.",
      );
    }
  },
};

export default profileService;
