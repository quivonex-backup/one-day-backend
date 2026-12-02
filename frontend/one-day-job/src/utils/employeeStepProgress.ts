
export const EMPLOYEE_PROGRESS_EVENT =
  "employee-step-progress-changed";

const validSteps = [
  "/worker/skills",
  "/worker/availability",
  "/worker/recommended-jobs",
  "/worker/applications",
  "/worker/my-jobs",
  "/worker/reviews",
  "/worker/notifications",
  "/worker/settings",
] as const;

export type EmployeeStepPath = (typeof validSteps)[number];

export function employeeProgressKey(): string {
  const identity =
    sessionStorage.getItem("user_email") ||
    sessionStorage.getItem("user_id") ||
    "current-employee";

  return `one-day-job:auto-completed-steps:${identity}`;
}

export function getCompletedEmployeeSteps(): EmployeeStepPath[] {
  try {
    const stored = localStorage.getItem(employeeProgressKey());
    const data: unknown = JSON.parse(stored || "[]");

    if (!Array.isArray(data)) return [];

    return data.filter(
      (path): path is EmployeeStepPath =>
        typeof path === "string" &&
        validSteps.includes(path as EmployeeStepPath)
    );
  } catch {
    return [];
  }
}

export function setEmployeeStepComplete(
  path: EmployeeStepPath,
  isComplete = true
): void {
  const completed = new Set(getCompletedEmployeeSteps());

  if (isComplete) {
    completed.add(path);
  } else {
    completed.delete(path);
  }

  localStorage.setItem(
    employeeProgressKey(),
    JSON.stringify([...completed])
  );

  window.dispatchEvent(
    new Event(EMPLOYEE_PROGRESS_EVENT)
  );
}
