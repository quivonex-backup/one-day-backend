
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import NumericValue from "./NumericValue";

import {
  UserRound,
  Wrench,
  CalendarCheck,
  BriefcaseBusiness,
  ClipboardList,
  CheckCircle2,
  Star,
  Bell,
  Settings,
} from "lucide-react";

import {
  EMPLOYEE_PROGRESS_EVENT,
  employeeProgressKey,
  getCompletedEmployeeSteps,
} from "../../utils/employeeStepProgress";

// ==========================================
// EMPLOYEE STEPPER CONFIGURATION
// Dashboard is intentionally excluded.
// Stepper starts with My Profile.
// ==========================================

const steps = [
  {
    title: "My Profile",
    path: "/worker/profile",
    icon: UserRound,
  },
  {
    title: "My Skills",
    path: "/worker/skills",
    icon: Wrench,
  },
  {
    title: "Availability",
    path: "/worker/availability",
    icon: CalendarCheck,
  },
  {
    title: "Recommended Jobs",
    path: "/worker/recommended-jobs",
    icon: BriefcaseBusiness,
  },
  {
    title: "My Applications",
    path: "/worker/applications",
    icon: ClipboardList,
  },
  {
    title: "My Jobs",
    path: "/worker/my-jobs",
    icon: BriefcaseBusiness,
  },
  {
    title: "Reviews",
    path: "/worker/reviews",
    icon: Star,
  },
  {
    title: "Notifications",
    path: "/worker/notifications",
    icon: Bell,
  },
  {
    title: "Settings",
    path: "/worker/settings",
    icon: Settings,
  },
] as const;

// These 8 workflow steps use automatic completion tracking.
// My Profile is a navigation step.
const trackedPaths = steps
  .filter((step) => step.path !== "/worker/profile")
  .map((step) => step.path);

// ==========================================
// EMPLOYEE STEPPER COMPONENT
// ==========================================

export default function EmployeeStepper() {
  const { pathname } = useLocation();

  const [completed, setCompleted] = useState<string[]>(
    () => getCompletedEmployeeSteps()
  );

  // ========================================
  // REFRESH AUTOMATIC COMPLETION
  // ========================================

  useEffect(() => {
    const refresh = () => {
      setCompleted(getCompletedEmployeeSteps());
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === employeeProgressKey()) {
        refresh();
      }
    };

    window.addEventListener(
      EMPLOYEE_PROGRESS_EVENT,
      refresh
    );

    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener(
        EMPLOYEE_PROGRESS_EVENT,
        refresh
      );

      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // ========================================
  // CALCULATE COMPLETION
  // ========================================

  const completedCount = trackedPaths.filter(
    (path) => completed.includes(path)
  ).length;

  const percentage = Math.round(
    (completedCount / trackedPaths.length) * 100
  );

  // ========================================
  // UI
  // ========================================

  return (
    <section
      aria-label="Employee progress"
      className="w-full bg-white"
    >

      {/* =====================================
          PROGRESS HEADER
      ===================================== */}

      <div className="mb-1 flex items-center justify-between gap-3">

        <h2 className="text-sm font-bold text-[#10264B]">
          Employee Steps
        </h2>

        <span className="text-xs font-semibold text-blue-700">
          Profile Completeness: {percentage}%
        </span>

      </div>

      {/* =====================================
          THIN BLUE PROGRESS BAR
      ===================================== */}

      <div
        className="mb-2 h-1.5 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label="Employee workflow completion"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
  className="h-full rounded-full bg-blue-600 transition-all duration-500"
  style={{ width: `${percentage}%` }}
/>
      </div>

      {/* =====================================
          HORIZONTAL STEPPER
      ===================================== */}

      <div className="overflow-x-auto pb-1">

        <div className="flex min-w-[1000px] items-start">

          {steps.map((step, index) => {
            const Icon = step.icon;

            // Detect currently selected page
            const isActive =
              pathname === step.path ||
              pathname.startsWith(`${step.path}/`);

            // Detect completed step
            const isDone = completed.includes(
              step.path
            );

            return (
              <div
                key={step.path}
                className="relative flex min-w-0 flex-1 flex-col items-center"
              >

                {/* CONNECTING LINE */}
                {index < steps.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute left-1/2 right-[-50%] top-[43px] h-0.5 bg-slate-200"
                  />
                )}

                {/* CLICKABLE STEP */}
                <Link
                  to={step.path}
                  title={step.title}
                  aria-current={
                    isActive ? "step" : undefined
                  }
                  className="relative z-10 flex w-full flex-col items-center gap-1 px-1 text-center"
                >

                  {/* STEP LABEL */}
                  <span
                    className={`flex h-7 items-end justify-center text-center text-[10px] font-semibold leading-tight ${
                      isDone || isActive
                        ? "text-blue-700"
                        : "text-slate-600"
                    }`}
                  >
                    {step.title}
                  </span>

                  {/* STEP ICON */}
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[3px] transition-colors ${
                      isDone
                        ? "border-blue-600 bg-blue-600 text-white"
                        : isActive
                        ? "border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-100"
                        : "border-slate-300 bg-white text-slate-500 hover:border-blue-500 hover:text-blue-700"
                    }`}
                  >

                    {isDone ? (
                      <CheckCircle2 size={17} />
                    ) : (
                      <Icon size={16} />
                    )}

                  </span>

                </Link>

              </div>
            );
          })}

        </div>

      </div>

      {/* =====================================
          COMPLETION COUNT
      ===================================== */}

      <p className="mt-0.5 text-right text-[11px] text-slate-500">
        <NumericValue>{completedCount}</NumericValue> of{" "}
        <NumericValue>{trackedPaths.length}</NumericValue> workflow steps
        completed
      </p>

    </section>
  );
}
