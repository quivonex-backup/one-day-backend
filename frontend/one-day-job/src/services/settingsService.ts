
export interface EmployeeSettings {
  emailNotifications: boolean;
  jobAlerts: boolean;
  darkMode: boolean;
}

const STORAGE_KEY = "employee_display_settings";

const defaultSettings: EmployeeSettings = {
  emailNotifications: true,
  jobAlerts: true,
  darkMode: false,
};

export const settingsService = {
  // Read settings saved in this browser
  getSettings: (): EmployeeSettings => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (!saved) {
        return { ...defaultSettings };
      }

      const parsed = JSON.parse(saved) as
        Partial<EmployeeSettings>;

      return {
        ...defaultSettings,
        ...parsed,
      };
    } catch {
      return { ...defaultSettings };
    }
  },

  // Save browser-only settings
  updateSettings: (
    settings: EmployeeSettings
  ): EmployeeSettings => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(settings)
    );

    return settings;
  },

  // Restore default settings
  resetSettings: (): EmployeeSettings => {
    localStorage.removeItem(STORAGE_KEY);

    return { ...defaultSettings };
  },
};

export default settingsService;
