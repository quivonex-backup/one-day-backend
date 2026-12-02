
import { Link, useLocation } from "react-router";
import NumericValue from "./NumericValue";

import {
  Building2,
  BriefcaseBusiness,
  ClipboardList,
  CreditCard,
  Crown,
  LockKeyhole,
  Search,
  Settings,
  Star,
  UserCheck,
  Wallet,
  CheckCircle2,
} from "lucide-react";

// ==========================================
// CONTRACTOR STEPS
// ==========================================

const steps = [
  {
    title: "Company Profile",
    path: "/contractor/profile",
    icon: Building2,
  },
  {
    title: "Post Job",
    path: "/contractor/post-job",
    icon: BriefcaseBusiness,
  },
  {
    title: "Manage Jobs",
    path: "/contractor/manage-jobs",
    icon: ClipboardList,
  },
  {
    title: "Find Workers",
    path: "/contractor/find-workers",
    icon: Search,
  },
  {
    title: "Applicants",
    path: "/contractor/applicants",
    icon: ClipboardList,
  },
  {
    title: "Hiring",
    path: "/contractor/hiring",
    icon: UserCheck,
  },
  {
    title: "Contact Unlocks",
    path: "/contractor/contact-unlocks",
    icon: LockKeyhole,
  },
  {
    title: "Subscriptions",
    path: "/contractor/subscriptions",
    icon: Crown,
  },
  {
    title: "Wallet",
    path: "/contractor/wallet",
    icon: Wallet,
  },
  {
    title: "Payments",
    path: "/contractor/payments",
    icon: CreditCard,
  },
  {
    title: "Reviews",
    path: "/contractor/reviews",
    icon: Star,
  },
  {
    title: "Settings",
    path: "/contractor/settings",
    icon: Settings,
  },
] as const;

// ==========================================
// STEPPER COMPONENT
// ==========================================

export default function ContractorStepper() {
  const { pathname } = useLocation();

  const profileComplete =
    sessionStorage.getItem(
      "has_employer_profile"
    ) === "true";

  const currentIndex = steps.findIndex(
    (step) =>
      pathname === step.path ||
      pathname.startsWith(`${step.path}/`)
  );

  return (
    <section
      aria-label="Contractor navigation steps"
      className="w-full bg-white"
    >
      {/* HEADER */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[#10264B]">
          Contractor Steps
        </h2>

        <span className="text-xs font-semibold text-blue-700">
          {currentIndex >= 0
            ? (
                <>
                  Step <NumericValue>{currentIndex + 1}</NumericValue> of{" "}
                  <NumericValue>{steps.length}</NumericValue>
                </>
              )
            : "Select a Step"}
        </span>
      </div>

      {/* POSITION INDICATOR */}
      <div
        role="progressbar"
        aria-label="Current contractor step position"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={
          currentIndex < 0 ? 0 : currentIndex + 1
        }
        className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className="h-full rounded-full bg-blue-600 transition-all duration-300"
          style={{
            width:
              currentIndex < 0
                ? "0%"
                : `${
                    ((currentIndex + 1) /
                      steps.length) *
                    100
                  }%`,
          }}
        />
      </div>

      {/* HORIZONTAL STEPPER */}
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-max items-start">
          {steps.map((step, index) => {
            const Icon = step.icon;

            const active =
              pathname === step.path ||
              pathname.startsWith(
                `${step.path}/`
              );

            // Only the Company Profile has
            // verified completion information.
            // Other pages are navigation steps,
            // not automatically completed tasks.
            const completed =
              index === 0 &&
              profileComplete;

            return (
              <div
                key={step.path}
                className="relative flex w-[100px] shrink-0 flex-col items-center sm:w-[112px]"
              >
                {index < steps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 right-[-50%] top-[43px] h-0.5 bg-slate-200"
                  />
                )}

                <Link
                  to={step.path}
                  title={step.title}
                  aria-current={
                    active ? "step" : undefined
                  }
                  className="relative z-10 flex w-full flex-col items-center gap-1 px-1 text-center"
                >
                  <span
                    className={`flex h-7 items-end justify-center text-[10px] font-semibold leading-tight ${
                      active || completed
                        ? "text-blue-700"
                        : "text-slate-600"
                    }`}
                  >
                    {step.title}
                  </span>

                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-[3px] transition ${
                      completed
                        ? "border-green-600 bg-green-600 text-white"
                        : active
                          ? "border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-100"
                          : "border-slate-300 bg-white text-slate-500 hover:border-blue-500"
                    }`}
                  >
                    {completed ? (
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

      <p className="mt-1 text-right text-[11px] text-slate-500">
        Current page position — not a
        completion percentage
      </p>
    </section>
  );
}
