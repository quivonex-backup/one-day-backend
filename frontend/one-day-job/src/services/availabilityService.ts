
export interface EmployeeAvailability {
  id: number;
  is_available: boolean;
  preferred_work_radius: number;
}

export interface UpdateAvailabilityPayload {
  is_available: boolean;
  preferred_work_radius: number;
}

export const availabilityService = {
  getAvailability: async (): Promise<EmployeeAvailability> => {
    throw new Error(
      "Availability settings are not supported by the current backend.",
    );
  },

  updateAvailability: async (
    _payload: UpdateAvailabilityPayload,
  ): Promise<EmployeeAvailability> => {
    throw new Error(
      "Availability settings are not supported by the current backend.",
    );
  },
};

export default availabilityService;
