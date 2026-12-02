import applicationsService, {
  type JobApplication,
} from "./applicationsService";

export const myJobsService = {
  // All applications of logged-in user.
  async getAll(): Promise<JobApplication[]> {
    return applicationsService.getMyApplications();
  },

  // Applications where the user was hired.
  async getHiredJobs(): Promise<JobApplication[]> {
    const applications = await myJobsService.getAll();

    return applications.filter(
      (application) => application.status === "HIRED",
    );
  },

  // Applications marked completed by the job owner.
  async getCompletedJobs(): Promise<JobApplication[]> {
    const applications = await myJobsService.getAll();

    return applications.filter(
      (application) =>
        application.status === "COMPLETED",
    );
  },
};

export default myJobsService;