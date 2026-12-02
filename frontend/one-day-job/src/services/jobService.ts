import api from "./api";
import axios from "axios";

export type JobStatus =
  | "DRAFT"
  | "PAYMENT_PENDING"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "PUBLISHED"
  | "REJECTED"
  | "CLOSED"
  | "COMPLETED"
  | "CANCELLED";

export type SalaryType =
  | "HOURLY"
  | "DAILY"
  | "MONTHLY"
  | "YEARLY"
  | "NEGOTIABLE";

export type JobDuration =
  | "ONE_DAY"
  | "SHORT_TERM"
  | "PART_TIME"
  | "FULL_TIME";

export type GenderPreference =
  | "ANY"
  | "MALE"
  | "FEMALE";

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

// Used by dropdowns in the Post Job form.
export interface DropdownOption {
  id: number;
  name: string;
}

// Result of creating / selecting a custom category or subcategory
// when the user chooses "Other" in the Post Job form.
export interface SuggestedOptionResult {
  option: DropdownOption;
  // true  = a new record was created
  // false = an existing record with the same name was reused
  isNew: boolean;
}

// Raw row returned by POST /common/job-subcategory/list/
// (the name key can differ between backends, so every variant is optional).
interface RawSubCategory {
  id: number;
  name?: string;
  subcategory_name?: string;
  job_subcategory_name?: string;
  sub_category_name?: string;
  title?: string;
  is_active?: boolean;
}

// Response from:
// POST /common/location/lookup-by-pincode/
export interface PincodeLookupOption {
  id: number;
  pincode: string;
  post_office: string;
  district_name: string;
  state_name: string;
  office_type: string;
  delivery_status: string;
}

// Keep the postal records and explicit manual-entry permission together.
export interface PincodeLookupResult {
  options: PincodeLookupOption[];
  manual_entry_allowed: boolean;
}

type PincodeLookupResponse = ApiResponse<
  PincodeLookupOption[] | {
    results?: PincodeLookupOption[];
    locations?: PincodeLookupOption[];
    manual_entry_allowed?: boolean;
  }
> & { manual_entry_allowed?: boolean };

export interface Job {
  id: number;
  posted_by: number | null;
  applied_count?: number | string | null;

  job_title: string;
  job_category: number;
  job_subcategory: number | null;
  employment_type: number | null;
  experience_level: number | null;
  job_duration: JobDuration;

  job_description: string;
  responsibilities: string;
  requirements: string;
  other_benefits?: string;
  company_name?: string;
  company_address?: string;
  posted_by_label?: string;
  external_apply?: boolean;
  external_apply_url?: string;

  salary_type: SalaryType;
  minimum_salary: string;
  maximum_salary: string;
  daily_wage: string;
  hourly_wage?: string | number;

  number_of_vacancies: number;

  skills: number[];
  languages: number[];

  address: string;
  state: number;
  district: number;
  location: number;
  pincode: string;

  postal_location?: PincodeLookupOption | null;
  district_name?: string;
  state_name?: string;
  distance_km?: number;

  job_latitude: string | null;
  job_longitude: string | null;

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

  gender_preference: GenderPreference;
  minimum_age: number;
  maximum_age: number;

  status: JobStatus;
  is_featured: boolean;
  is_urgent: boolean;
  is_active: boolean;

  created_at: string;
  updated_at: string;
}

export interface CreateJobPayload {
  job_title: string;
  job_category: number;
  job_subcategory?: number | null;
  employment_type?: number | null;
  experience_level?: number | null;
  job_duration: JobDuration;

  job_description: string;
  responsibilities?: string;
  other_benefits?: string;
  requirements?: string;
  company_name?: string;
  company_address?: string;
  external_apply?: boolean;
  external_apply_url?: string;

  salary_type: SalaryType;
  minimum_salary?: number | string;
  maximum_salary?: number | string;
  daily_wage?: number | string;
  hourly_wage?: number | string;

  number_of_vacancies: number;

  skills?: number[];
  languages?: number[];

  address: string;
  // Legacy fields remain accepted by callers; postal_location_id is the official selector.
  state?: number;
  district?: number;
  location?: number;
  postal_location_id?: number;
  pincode?: string;
  manual_location?: boolean;
  manual_pincode?: string;
  manual_district?: string;
  manual_state?: string;

  job_latitude?: number | string | null;
  job_longitude?: number | string | null;

  working_days?: string;
  start_time: string;
  end_time: string;
  job_start_date: string;
  job_end_date: string;
  application_deadline: string;

  food_provided?: boolean;
  accommodation_provided?: boolean;
  transport_provided?: boolean;
  resume_required?: boolean;

  gender_preference?: GenderPreference;
  minimum_age?: number;
  maximum_age?: number;

  is_featured?: boolean;
  is_urgent?: boolean;
}

export interface NearbyGpsFilters {
  latitude: number;
  longitude: number;
  radius_km?: number;
  page?: number;
  page_size?: number;
}

export interface NearbyJobsPage {
  jobs: Job[];
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  radius_km: number;
}

export interface JobFilters {
  job_category?: number;
  job_subcategory?: number;
  employment_type?: number;
  state?: number;
  district?: number;
  salary_type?: SalaryType;
  job_duration?: JobDuration;
}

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

export const jobService = {
  // ========================================
  // DROPDOWN / MASTER DATA APIs
  // ========================================

  async getJobCategories(): Promise<DropdownOption[]> {
    const response = await api.post<
      ApiResponse<DropdownOption[]>
    >("/common/job-category/list/", {});

    return readResponse(
      response.data,
      "Unable to load categories.",
    );
  },

  // Subcategories of one job category.
  // POST /common/job-subcategory/list/
  async getJobSubCategories(
    categoryId: number,
  ): Promise<DropdownOption[]> {
    const response = await api.post<
      ApiResponse<RawSubCategory[]>
    >("/common/job-subcategory/list/", {
      // The backend reads one of these keys; extra keys are ignored.
      category_id: categoryId,
      job_category_id: categoryId,
      job_category: categoryId,
    });

    const rows = readResponse(
      response.data,
      "Unable to load job subcategories.",
    );

    return (rows ?? [])
      .filter((row) => row.is_active !== false)
      .map((row) => ({
        id: row.id,
        name:
          row.name ??
          row.subcategory_name ??
          row.job_subcategory_name ??
          row.sub_category_name ??
          row.title ??
          `Subcategory ${row.id}`,
      }));
  },

  // Creates a custom category (or reuses an existing one with the same name)
  // when the user chooses "Other" as the category.
  // POST /common/job-category/suggest/
  async suggestJobCategory(
    name: string,
  ): Promise<SuggestedOptionResult> {
    const response = await api.post<
      ApiResponse<DropdownOption> & { is_new?: boolean }
    >("/common/job-category/suggest/", {
      name: name.trim(),
    });

    const option = readResponse(
      response.data,
      "Unable to save the new category.",
    );

    return {
      option,
      isNew: Boolean(response.data.is_new),
    };
  },

  // Creates a custom subcategory under a category (or reuses an existing one)
  // when the user chooses "Other" as the subcategory.
  // POST /common/job-subcategory/suggest/
  async suggestJobSubCategory(
    categoryId: number,
    name: string,
  ): Promise<SuggestedOptionResult> {
    const response = await api.post<
      ApiResponse<DropdownOption> & { is_new?: boolean }
    >("/common/job-subcategory/suggest/", {
      category_id: categoryId,
      name: name.trim(),
    });

    const option = readResponse(
      response.data,
      "Unable to save the new subcategory.",
    );

    return {
      option,
      isNew: Boolean(response.data.is_new),
    };
  },

  async getEmploymentTypes(): Promise<DropdownOption[]> {
    const response = await api.post<
      ApiResponse<DropdownOption[]>
    >("/common/employment-type/list/", {});

    return readResponse(
      response.data,
      "Unable to load employment types.",
    );
  },

  async getExperienceLevels(): Promise<DropdownOption[]> {
    const response = await api.post<ApiResponse<DropdownOption[]>>(
      "/common/experience-level/list/",
      {},
    );

    return readResponse(
      response.data,
      "Unable to load experience levels.",
    );
  },

  async getStates(): Promise<DropdownOption[]> {
    const response = await api.post<
      ApiResponse<DropdownOption[]>
    >("/common/state/list/", {});

    return readResponse(
      response.data,
      "Unable to load states.",
    );
  },

  async getDistricts(
    stateId: number,
  ): Promise<DropdownOption[]> {
    const response = await api.post<
      ApiResponse<DropdownOption[]>
    >("/common/district/list/", {
      state_id: stateId,
    });

    return readResponse(
      response.data,
      "Unable to load districts.",
    );
  },

  async getTalukas(
    districtId: number,
  ): Promise<DropdownOption[]> {
    const response = await api.post<
      ApiResponse<DropdownOption[]>
    >("/common/taluka/list/", {
      district_id: districtId,
    });

    return readResponse(
      response.data,
      "Unable to load talukas.",
    );
  },

  async getLocations(
    talukaId: number,
  ): Promise<DropdownOption[]> {
    const response = await api.post<
      ApiResponse<DropdownOption[]>
    >("/common/location/list/", {
      taluka_id: talukaId,
    });

    return readResponse(
      response.data,
      "Unable to load locations.",
    );
  },

  // Pincode -> Post office / State / District lookup.
  async lookupPincode(
    pincode: string,
  ): Promise<PincodeLookupOption[]> {
    const response = await api.post<ApiResponse<PincodeLookupOption[]>>(
      "/common/location/lookup-by-pincode/", { pincode },
    );
    return readResponse(response.data, "Unable to fetch pincode details.");
  },

  // The backend explicitly returns HTTP 404 for a missing postal record.
  async lookupPincodeDetails(pincode: string): Promise<PincodeLookupResult> {
    let body: PincodeLookupResponse;
    try {
      const response = await api.post<PincodeLookupResponse>(
        "/common/location/lookup-by-pincode/", { pincode },
      );
      body = response.data;
    } catch (error: unknown) {
      if (axios.isAxiosError<PincodeLookupResponse>(error) &&
          error.response?.status === 404 &&
          error.response.data?.manual_entry_allowed === true &&
          Array.isArray(error.response.data.data) &&
          error.response.data.data.length === 0) {
        return { options: [], manual_entry_allowed: true };
      }
      throw error;
    }
    // Also support an API client configured to resolve HTTP 404 responses.
    if (body.manual_entry_allowed === true && Array.isArray(body.data) &&
        body.data.length === 0) {
      return { options: [], manual_entry_allowed: true };
    }
    const data = readResponse(body, "Unable to fetch pincode details.");
    const options = Array.isArray(data)
      ? data
      : data?.results ?? data?.locations;

    if (!Array.isArray(options)) {
      throw new Error("Unexpected pincode lookup response.");
    }

    const manualAllowed = body.manual_entry_allowed === true ||
      (!Array.isArray(data) && data?.manual_entry_allowed === true);

    return {
      options,
      manual_entry_allowed: options.length === 0 && manualAllowed,
    };
  },

  // ========================================
  // PUBLIC JOB APIs
  // ========================================

  async searchJobs(keyword = ""): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/search/",
      {
        keyword: keyword.trim(),
      },
    );

    return readResponse(
      response.data,
      "Unable to search jobs.",
    );
  },

  async getFeaturedJobs(): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/featured/",
      {},
    );

    return readResponse(
      response.data,
      "Unable to load featured jobs.",
    );
  },

  async getUrgentJobs(): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/urgent/",
      {},
    );

    return readResponse(
      response.data,
      "Unable to load urgent jobs.",
    );
  },

  async filterJobs(
    filters: JobFilters,
  ): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/filter/",
      filters,
    );

    return readResponse(
      response.data,
      "Unable to filter jobs.",
    );
  },

  async getPublicJobDetail(
    jobId: number,
  ): Promise<Job> {
    const response = await api.post<ApiResponse<Job>>(
      "/jobs/public-detail/",
      {
        id: jobId,
      },
    );

    return readResponse(
      response.data,
      "Unable to load job details.",
    );
  },

  async getNearbyJobs(
    filters: Pick<
      JobFilters,
      "state" | "district"
    > & {
      taluka?: number;
      location?: number;
    },
  ): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/nearby/",
      filters,
    );

    return readResponse(
      response.data,
      "Unable to load nearby jobs.",
    );
  },

  // GPS search is separate so existing district-based searches remain unchanged.
  async getNearbyJobsByGps(filters: NearbyGpsFilters): Promise<NearbyJobsPage> {
    const response = await api.post<ApiResponse<Job[]> & {
      page: number; page_size: number; total_pages: number; radius_km: number;
    }>("/jobs/nearby/", filters);
    const body = response.data;
    const jobs = readResponse(body, "Unable to load nearby jobs.");
    return {
      jobs,
      count: body.count ?? jobs.length,
      page: body.page,
      page_size: body.page_size,
      total_pages: body.total_pages,
      radius_km: body.radius_km,
    };
  },

  // ========================================
  // EMPLOYER JOB APIs
  // ========================================

  async createJob(
    payload: CreateJobPayload,
  ): Promise<Job> {
    const response = await api.post<ApiResponse<Job>>(
      "/jobs/create/",
      payload,
    );

    return readResponse(
      response.data,
      "Unable to create job.",
    );
  },

  async getMyJobs(): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/my-jobs/",
      {},
    );

    return readResponse(
      response.data,
      "Unable to load your jobs.",
    );
  },

  async getMyJobDetail(
    jobId: number,
  ): Promise<Job> {
    const response = await api.post<ApiResponse<Job>>(
      "/jobs/detail/",
      {
        id: jobId,
      },
    );

    return readResponse(
      response.data,
      "Unable to load job details.",
    );
  },

  async updateJob(
    jobId: number,
    payload: Partial<CreateJobPayload>,
  ): Promise<Job> {
    const response = await api.post<ApiResponse<Job>>(
      "/jobs/update/",
      {
        id: jobId,
        ...payload,
      },
    );

    return readResponse(
      response.data,
      "Unable to update job.",
    );
  },

  async deleteJob(jobId: number): Promise<void> {
    const response = await api.post<ApiResponse<null>>(
      "/jobs/delete/",
      {
        id: jobId,
      },
    );

    readResponse(
      response.data,
      "Unable to delete job.",
    );
  },

  async closeJob(jobId: number): Promise<void> {
    const response = await api.post<ApiResponse<null>>(
      "/jobs/close/",
      {
        id: jobId,
      },
    );

    readResponse(
      response.data,
      "Unable to close job.",
    );
  },

  async cancelJob(jobId: number): Promise<void> {
    const response = await api.post<ApiResponse<null>>(
      "/jobs/cancel/",
      {
        id: jobId,
      },
    );

    readResponse(
      response.data,
      "Unable to cancel job.",
    );
  },

  // ========================================
  // EMPLOYER JOB STATUS APIs
  // ========================================

  async getDraftJobs(): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/draft-jobs/",
      {},
    );

    return readResponse(
      response.data,
      "Unable to load draft jobs.",
    );
  },

  async getPendingApprovalJobs(): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/pending-approval/",
      {},
    );

    return readResponse(
      response.data,
      "Unable to load pending jobs.",
    );
  },

  async getPublishedJobs(): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/published/",
      {},
    );

    return readResponse(
      response.data,
      "Unable to load published jobs.",
    );
  },

  async getRejectedJobs(): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/rejected/",
      {},
    );

    return readResponse(
      response.data,
      "Unable to load rejected jobs.",
    );
  },

  async getClosedJobs(): Promise<Job[]> {
    const response = await api.post<ApiResponse<Job[]>>(
      "/jobs/closed/",
      {},
    );

    return readResponse(
      response.data,
      "Unable to load closed jobs.",
    );
  },
};

export default jobService;