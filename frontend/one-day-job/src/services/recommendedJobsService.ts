
import api from "./api";
import profileService from "./profileService";

export interface RecommendedJob {
  id: number;
  job_title: string;
  job_description: string;
  address?: string;
  skills?: number[];
  salary_type?: string;
  minimum_salary?: string | number;
  maximum_salary?: string | number;
  daily_wage?: string | number;
  job_duration?: string;
  is_featured?: boolean;
  is_urgent?: boolean;
}

export interface EmployeeSkillData {
  skills: number[];
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface JobWithMatch extends RecommendedJob {
  matchingSkills: number;
}

export const recommendedJobsService = {
  // Fetch published jobs from existing backend API
  getAllJobs: async (keyword = "") => {
    const response = await api.post<
      ApiResponse<RecommendedJob[]>
    >("/jobs/search/", { keyword });

    return response.data;
  },

  // Get employee skills for recommendation sorting
  getMySkills: async () => {
    const profile = await profileService.getProfile();
    const data: EmployeeSkillData = {
      skills: profile.skills || [],
    };

    return {
      success: true,
      data,
    };
  },

  // Fetch an individual published job
  getJobDetails: async (jobId: number) => {
    const response = await api.post<
      ApiResponse<RecommendedJob>
    >("/jobs/public-detail/", {
      id: jobId,
    });

    return response.data;
  },

  // Sort published jobs by matching skill count
  sortBySkills: (
    jobs: RecommendedJob[],
    skillIds: number[]
  ): JobWithMatch[] => {
    return jobs
      .map((job) => ({
        ...job,
        matchingSkills: (job.skills || []).filter(
          (skillId) => skillIds.includes(skillId)
        ).length,
      }))
      .sort(
        (a, b) =>
          b.matchingSkills - a.matchingSkills
      );
  },
};

export default recommendedJobsService;
