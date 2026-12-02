
export const EMPLOYER_PROGRESS_EVENT =
  "employer-step-progress-changed";

export const employerTrackedSteps = [
  "/contractor/profile",
  "/contractor/post-job",
  "/contractor/manage-jobs",
  "/contractor/find-workers",
  "/contractor/applicants",
  "/contractor/hiring",
] as const;

export type EmployerStepPath =
  (typeof employerTrackedSteps)[number];

export function employerProgressKey(): string {
  const identity =
    sessionStorage.getItem("user_id") ||
    sessionStorage.getItem("user_email") ||
    "guest";

  return `one-day-job:employer-progress:${identity}`;
}

export function getCompletedEmployerSteps(): EmployerStepPath[] {
  try {
    const stored = localStorage.getItem(
      employerProgressKey()
    );

    const data: unknown = JSON.parse(stored || "[]");

    if (!Array.isArray(data)) return [];

    return data.filter(
      (path): path is EmployerStepPath =>
        typeof path === "string" &&
        employerTrackedSteps.includes(
          path as EmployerStepPath
        )
    );
  } catch {
    return [];
  }
}

export function setEmployerStepComplete(
  path: EmployerStepPath,
  isComplete = true
): void {
  const completed = new Set(
    getCompletedEmployerSteps()
  );

  if (isComplete) {
    completed.add(path);
  } else {
    completed.delete(path);
  }

  localStorage.setItem(
    employerProgressKey(),
    JSON.stringify([...completed])
  );

  window.dispatchEvent(
    new Event(EMPLOYER_PROGRESS_EVENT)
  );
}
