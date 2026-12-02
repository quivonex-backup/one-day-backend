
import api from "./api";
import profileService from "./profileService";

// ==========================================
// TYPES
// ==========================================

export interface Skill {
  id: number;
  name: string;
  is_active?: boolean;
}

export interface EmployeeDetails {
  id?: number;
  full_name: string;
  skills: number[];
  custom_skills: string;
  has_profile_picture?: boolean;
  profile_picture?: string | null;
}

export interface SkillsApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  errors?: Record<string, string | string[]>;
}

export interface UpdateSkillsPayload {
  skills: number[];
  custom_skills?: string;
}

// ==========================================
// VALIDATION
// ==========================================

function validateSkillIds(skillIds: number[]): void {
  if (!Array.isArray(skillIds)) {
    throw new Error("Invalid skills selection.");
  }

  if (
    skillIds.some(
      (id) => !Number.isInteger(id) || id <= 0
    )
  ) {
    throw new Error("Invalid skill ID.");
  }
}

function validateCustomSkills(
  customSkills: string
): string {
  const normalized = customSkills.trim();

  if (normalized.length > 1000) {
    throw new Error(
      "Custom skills cannot exceed 1000 characters."
    );
  }

  return normalized;
}

function employeeDetailsFromProfile(
  profile: Awaited<ReturnType<typeof profileService.getProfile>>,
): EmployeeDetails {
  return {
    full_name: profile.full_name,
    skills: profile.skills || [],
    custom_skills: "",
    profile_picture: profile.profile_picture,
  };
}

// ==========================================
// SKILLS SERVICE
// ==========================================

export const skillsService = {
  // ========================================
  // 1. FETCH AVAILABLE SKILLS
  // ========================================

  getAllSkills: async (): Promise<
    SkillsApiResponse<Skill[]>
  > => {
    const response = await api.post<
      SkillsApiResponse<Skill[]>
    >(
      "/common/skill/list/",
      {},
    );

    if (!response.data.success) {
      throw new Error(
        response.data.message ||
          "Unable to fetch available skills."
      );
    }

    return response.data;
  },

  // ========================================
  // 2. FETCH EMPLOYEE PROFILE AND SKILLS
  // ========================================

  getEmployeeSkills: async (): Promise<
    SkillsApiResponse<EmployeeDetails>
  > => {
    const profile = await profileService.getProfile();
    return {
      success: true,
      data: employeeDetailsFromProfile(profile),
    };
  },

  // ========================================
  // 3. UPDATE PREDEFINED SKILLS
  // ========================================

  // Compatible with the existing Skills.tsx:
  // skillsService.updateSkills(selectedSkills)

  updateSkills: async (
    skillIds: number[]
  ): Promise<
    SkillsApiResponse<EmployeeDetails>
  > => {
    validateSkillIds(skillIds);

    // Keep current custom skills unchanged.
    // Django validates that an Employee has
    // predefined skills or custom skills.

    const profile = await profileService.updateSkills({
      skills: skillIds,
    });
    return {
      success: true,
      data: employeeDetailsFromProfile(profile),
    };
  },

  // ========================================
  // 4. UPDATE PREDEFINED + CUSTOM SKILLS
  // ========================================

  updateEmployeeSkills: async (
    payload: UpdateSkillsPayload
  ): Promise<
    SkillsApiResponse<EmployeeDetails>
  > => {
    validateSkillIds(payload.skills);

    const customSkills = validateCustomSkills(
      payload.custom_skills || ""
    );

    if (
      payload.skills.length === 0 &&
      !customSkills
    ) {
      throw new Error(
        "Select at least one skill or enter a custom skill."
      );
    }

    if (customSkills) {
      throw new Error(
        "The current backend saves catalog skills only; custom skills cannot be synced yet.",
      );
    }

    return skillsService.updateSkills(payload.skills);
  },

  // ========================================
  // 5. ADD CUSTOM SKILLS
  // ========================================

  addCustomSkills: async (
    customSkills: string
  ): Promise<
    SkillsApiResponse<EmployeeDetails>
  > => {
    const validatedSkills =
      validateCustomSkills(customSkills);

    if (!validatedSkills) {
      throw new Error(
        "Please enter at least one custom skill."
      );
    }

    throw new Error(
      "The current backend does not support saving custom skills.",
    );
  },

  // ========================================
  // 6. VALIDATE SKILL FORM
  // ========================================

  validateSkills: (
    skillIds: number[],
    customSkills = ""
  ): boolean => {
    validateSkillIds(skillIds);

    const custom =
      validateCustomSkills(customSkills);

    return (
      skillIds.length > 0 ||
      custom.length > 0
    );
  },
};

export default skillsService;
