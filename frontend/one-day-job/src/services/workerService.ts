import api from "./api";
import profileService from "./profileService";
export type {
  UserProfile as WorkerProfile,
  UpdateProfilePayload as WorkerProfilePayload,
} from "./profileService";
export interface DropdownOption {
  id: number;
  name: string;
  is_active?: boolean;
  category_id?: number;
}
interface Result {
  success: boolean;
  message?: string;
  data: DropdownOption[];
}
function options(value: Result): DropdownOption[] {
  if (!value.success || !Array.isArray(value.data))
    throw new Error(value.message || "Invalid dropdown response.");
  return value.data.filter((item) => item.is_active !== false);
}
export const workerService = {
 async getProfile() {
  return profileService.getProfile();
},

async updateProfile(
  payload: import("./profileService").UpdateProfilePayload,
) {
  return profileService.updateProfile(payload);
},
  async getCategories(signal?: AbortSignal) {
    return options(
      (await api.post<Result>("/common/job-category/list/", {}, { signal }))
        .data,
    );
  },
  async getSubcategories(categoryId: number, signal?: AbortSignal) {
    if (!Number.isInteger(categoryId) || categoryId <= 0)
      throw new Error("Select a valid category.");
    return options(
      (
        await api.post<Result>(
          "/common/job-subcategory/list/",
          { category_id: categoryId },
          { signal },
        )
      ).data,
    );
  },
  async getSkills(search = "", signal?: AbortSignal) {
    const availableSkills = options(
      (
        await api.post<Result>(
          "/common/skill/list/",
          {},
          { signal },
        )
      ).data,
    );
    const query = search.trim().toLocaleLowerCase();
    return query
      ? availableSkills.filter((skill) =>
          skill.name.toLocaleLowerCase().includes(query),
        )
      : availableSkills;
  },
};
export default workerService;
