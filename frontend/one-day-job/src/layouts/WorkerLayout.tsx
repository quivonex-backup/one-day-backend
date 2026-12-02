import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { Link, NavLink, Outlet, useLocation } from "react-router";

import {
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileText,
  Home,
  Menu,
  MessageSquare,
  PlusCircle,
  UserRound,
  UsersRound,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import RouteLoading from "../components/common/RouteLoading";

// ==========================================
// SETTINGS
// ==========================================

// Distance (in px) from the top of the screen where the desktop sidebar
// sticks while you scroll. Set it to your Navbar height plus a little space.
const SIDEBAR_TOP = 88;

// ==========================================
// TYPES AND NAVIGATION DATA
// ==========================================

type Mode = "account" | "posting";

interface NavigationItem {
  to: string;
  label: string;
  icon: LucideIcon;
  description: string;
  end?: boolean;
}

interface ModeConfig {
  key: Mode;
  switchLabel: string;
  badge: string;
  menuLabel: string;
  title: string;
  description: string;
  home: string;
  profile: string;
  icon: LucideIcon;
  items: NavigationItem[];
  accent: {
    solid: string;
    soft: string;
    softText: string;
    tile: string;
    ring: string;
    dot: string;
    hover: string;
  };
}

const accountLinks: NavigationItem[] = [
  {
    to: "/worker",
    label: "Dashboard",
    icon: Home,
    description: "See a summary of your worker account.",
    end: true,
  },
  {
    to: "/worker/skills",
    label: "My Skills",
    icon: Wrench,
    description: "Add skills to help contractors find suitable candidates.",
  },
  {
    to: "/worker/recommended-jobs",
    label: "Recommended Jobs",
    icon: BriefcaseBusiness,
    description: "Find published jobs that match the skills on your profile.",
  },
  {
    to: "/worker/applications",
    label: "My Applications",
    icon: FileText,
    description: "Check the status and history of your job applications.",
  },
  {
    to: "/worker/my-jobs",
    label: "My Work",
    icon: ClipboardList,
    description: "Review jobs where you have been hired.",
  },
  // {
  //   to: "/worker/wallet",
  //   label: "Wallet",
  //   icon: WalletIcon,
  //   description: "Review your wallet activity and balance.",
  // },
  {
    to: "/worker/reviews",
    label: "Reviews",
    icon: MessageSquare,
    description: "View reviews connected to your work.",
  },
];

const jobPostingLinks: NavigationItem[] = [
  {
    to: "/contractor",
    label: "Job Posts Dashboard",
    icon: Home,
    description: "See a summary of your job posts and hiring activity.",
    end: true,
  },
  {
    to: "/contractor/post-job",
    label: "Post a Job",
    icon: PlusCircle,
    description: "Create a job listing and publish it for workers to find.",
  },
  {
    to: "/contractor/manage-jobs",
    label: "My Job Posts",
    icon: BriefcaseBusiness,
    description: "Review and manage the jobs you have posted.",
  },
  {
    to: "/contractor/subscriptions",
    label: "Subscriptions",
    icon: CreditCard,
    description: "View contractor subscription information.",
  },
  // {
  //   to: "/contractor/wallet",
  //   label: "Wallet",
  //   icon: WalletIcon,
  //   description: "Review your wallet activity and balance.",
  // },
  {
    to: "/contractor/applicants",
    label: "Applicants",
    icon: UsersRound,
    description: "Review applicants and update their hiring status.",
  },
  // {
  //   to: "/contractor/hiring",
  //   label: "Hiring Management",
  //   icon: UserCheck,
  //   description: "Manage shortlisted and hired applicants, completion and no-show reports.",
  // },
  {
    to: "/contractor/payments",
    label: "Payments",
    icon: CreditCard,
    description: "View payment history, retry eligible payments and manage support requests.",
  },
  {
    to: "/contractor/reviews",
    label: "Reviews",
    icon: MessageSquare,
    description: "View reviews connected to your hiring activity.",
  },
];

const modes: Record<Mode, ModeConfig> = {
  account: {
    key: "account",
    switchLabel: "As Worker",
    badge: "Worker",
    menuLabel: "Worker menu",
    title: "Your Account",
    description: "Profile, applications and work",
    home: "/worker",
    profile: "/worker/profile",
    icon: UserRound,
    items: accountLinks,
    accent: {
      solid: "bg-worker-primary text-white",
      soft: "bg-worker-light",
      softText: "text-worker-dark",
      tile: "bg-worker-primary text-white",
      ring: "focus-visible:outline-worker-primary",
      dot: "bg-worker-primary",
      hover: "hover:border-worker-primary/20 hover:bg-worker-light hover:text-worker-dark",
    },
  },
  posting: {
    key: "posting",
    switchLabel: "As Contractor",
    badge: "Contractor",
    menuLabel: "Contractor menu",
    title: "Your Job Posts",
    description: "Post jobs and manage applicants",
    home: "/contractor",
    profile: "/contractor/profile",
    icon: BriefcaseBusiness,
    items: jobPostingLinks,
   accent: {
  solid: "bg-orange-500 text-white",
  soft: "bg-orange-50",
  softText: "text-orange-700",
  tile: "bg-orange-500 text-white",
  ring: "focus-visible:outline-orange-500",
  dot: "bg-orange-500",
  hover: "hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700",
},
  },
};

function getMode(pathname: string): Mode {
  return pathname.startsWith("/contractor") ? "posting" : "account";
}

function stripTrailingSlash(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/";
}

// Name of the page the user is on, shown in the mobile top bar.
function getCurrentLabel(pathname: string, mode: ModeConfig): string {
  const clean = stripTrailingSlash(pathname);

  if (clean === mode.profile || clean.endsWith("/profile")) return "My Profile";

  const match = [...mode.items]
    .sort((a, b) => b.to.length - a.to.length)
    .find((item) => clean === item.to || clean.startsWith(`${item.to}/`));

  return match?.label ?? mode.title;
}

// ==========================================
// MODE SWITCH (Worker / Contractor)
// ==========================================

function ModeSwitch({ current }: { current: Mode }) {
  return (
    <div
      className="grid grid-cols-2 gap-1 rounded-lg bg-surface-muted p-1"
      role="group"
      aria-label="Switch between worker and contractor"
    >
      {(Object.keys(modes) as Mode[]).map((key) => {
        const mode = modes[key];
        const active = key === current;
        const Icon = mode.icon;

        return (
          <Link
            key={key}
            to={mode.home}
            data-first-use-guide={`mode:${key}`}
            data-first-use-title={`Switch to ${mode.switchLabel}`}
            data-first-use-description={
              key === "account"
                ? "Open your worker dashboard to find jobs and manage applications."
                : "Open your contractor dashboard to post jobs and manage applicants."
            }
            aria-current={active ? "true" : undefined}
            className={`flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${mode.accent.ring} ${
              active
                ? `${key === "posting" ? "bg-orange-500 text-white" : mode.accent.solid} shadow-sm`
                : "text-content-secondary hover:bg-white hover:text-brand-dark"
            }`}
          >
            <Icon size={14} className="shrink-0" />
            <span className="whitespace-nowrap">{mode.switchLabel}</span>
          </Link>
        );
      })}
    </div>
  );
}

// ==========================================
// DESKTOP SIDEBAR
// ==========================================

function Sidebar({ mode }: { mode: ModeConfig }) {
  return (
    <aside
  className="hidden min-h-[calc(100vh-110px)] w-64 shrink-0 self-start lg:block"
  style={{ position: "sticky", top: SIDEBAR_TOP }}
>
      <nav
        aria-label="Account navigation"
        className="max-h-[calc(100dvh-100px)] overflow-y-auto overscroll-contain rounded-xl border border-line-default bg-white p-3 shadow-sm"
      >
        <ModeSwitch current={mode.key} />

        <div className="mt-4 px-1">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${mode.accent.tile}`}
            >
              <mode.icon size={18} />
            </span>

            <div className="min-w-0">
              <h2 className="text-[13px] font-semibold text-brand-dark">
                {mode.title}
              </h2>
              <p className="text-[11px] text-content-muted">{mode.description}</p>
            </div>
          </div>

          <NavLink
            to={mode.profile}
            data-first-use-guide="nav:/profile"
            data-first-use-title="My Profile"
            data-first-use-description="Update your personal details and resume."
            className={({ isActive }) =>
              `mt-3 inline-flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 ${
                mode.accent.ring
              } ${
                isActive
                  ? `border-transparent ${mode.accent.soft} ${mode.accent.softText}`
                  : `border-line-default bg-white text-content-secondary ${mode.accent.hover}`
              }`
            }
          >
            <UserRound size={15} />
            My Profile
          </NavLink>
        </div>

        <ul className="mt-3 space-y-0.5">
          {mode.items.map((item) => {
            const Icon = item.icon;

            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  data-first-use-guide={`nav:${item.to}`}
                  data-first-use-title={item.label}
                  data-first-use-description={item.description}
                  className={({ isActive }) =>
                    `group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition focus-visible:outline focus-visible:outline-2 ${
                      mode.accent.ring
                    } ${
                      isActive
                        ? `${mode.accent.soft} ${mode.accent.softText}`
                        : "text-content-secondary hover:bg-surface-page hover:text-brand-dark"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={16}
                        className={
                          isActive
                            ? mode.accent.softText
                            : "text-content-muted group-hover:text-content-secondary"
                        }
                      />

                      <span className="flex-1">{item.label}</span>

                      {isActive && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${mode.accent.dot}`}
                        />
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}

// ==========================================
// MOBILE / TABLET: TOP BAR + SLIDE-IN SIDEBAR DRAWER
// ==========================================

function MobileNav({ mode }: { mode: ModeConfig }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const currentLabel = getCurrentLabel(pathname, mode);
  const isHome = stripTrailingSlash(pathname) === mode.home;

  const closeDrawer = useCallback(() => setOpen(false), []);

  // Close the drawer whenever the page changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // While open: lock page scroll, close on Escape, keep Tab focus inside the drawer.
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    closeRef.current?.focus();

    const trigger = triggerRef.current;

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [open]);

  // Close automatically if the screen grows to desktop size.
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent): void => {
      if (event.matches) setOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      {/* TOP BAR: menu button, back button, mode badge + current page name */}
      <div className="border-b border-line-default bg-white lg:hidden">
        <div className="mx-auto flex max-w-[1600px] items-center gap-2 px-4 py-2 sm:gap-3 sm:px-6">
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Open ${mode.menuLabel}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-sm transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${mode.accent.solid} ${mode.accent.ring}`}
          >
            <Menu size={18} strokeWidth={2.5} />
          </button>

          {!isHome && (
            <Link
              to={mode.home}
              aria-label="Back to dashboard"
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-default bg-white text-content-secondary transition hover:bg-surface-page focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${mode.accent.ring}`}
            >
              <ChevronLeft size={16} />
            </Link>
          )}

          <div className="min-w-0 flex-1">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${mode.accent.soft} ${mode.accent.softText}`}
            >
              {mode.badge}
            </span>
            <p className="mt-0.5 truncate text-[13px] font-semibold text-brand-dark">
              {currentLabel}
            </p>
          </div>
        </div>
      </div>

      {/* DRAWER */}
      <div
        className={`fixed inset-0 z-[60] transition-[visibility] duration-300 lg:hidden ${
          open ? "visible" : "invisible"
        }`}
        aria-hidden={!open}
      >
        {/* Dim background: tap to close */}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close menu"
          onClick={closeDrawer}
          className={`absolute inset-0 bg-brand-dark/50 transition-opacity duration-300 ${
            open ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Sliding panel */}
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={mode.menuLabel}
          className={`absolute inset-y-0 left-0 flex w-[80%] max-w-xs flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* Header: colored profile block */}
          <div
            className={`flex items-start gap-3 border-b border-line-default px-4 pb-3.5 pt-3.5 ${mode.accent.soft} ${mode.accent.softText}`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
              <mode.icon size={20} />
            </span>

            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold">{mode.title}</h2>
              <p className="mt-0.5 text-[11px] text-content-secondary">
                {mode.description}
              </p>

              <Link
                to={mode.profile}
                data-first-use-guide="nav:/profile"
                data-first-use-title="My Profile"
                data-first-use-description="Update your personal details and resume."
                className={`mt-2.5 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${mode.accent.solid} ${mode.accent.ring}`}
              >
                <UserRound size={13} />
                View &amp; update profile
              </Link>
            </div>

            <button
              ref={closeRef}
              type="button"
              onClick={closeDrawer}
              aria-label="Close menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-brand-dark transition hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
            >
              <X size={16} />
            </button>
          </div>

          {/* Scrollable body */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6 pt-3">
            <ModeSwitch current={mode.key} />

            <p className="mt-4 px-2 text-[10px] font-bold uppercase tracking-wide text-content-muted">
              Menu
            </p>

            <ul className="mt-1.5 space-y-0.5">
              {mode.items.map((item) => {
                const Icon = item.icon;

                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      data-first-use-guide={`nav:${item.to}`}
                      data-first-use-title={item.label}
                      data-first-use-description={item.description}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition focus-visible:outline focus-visible:outline-2 ${
                          mode.accent.ring
                        } ${
                          isActive
                            ? `${mode.accent.soft} ${mode.accent.softText}`
                            : "text-content-secondary hover:bg-surface-page"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              isActive
                                ? mode.accent.tile
                                : "bg-surface-muted text-content-muted"
                            }`}
                          >
                            <Icon size={16} />
                          </span>

                          <span className="min-w-0 flex-1 break-words">
                            {item.label}
                          </span>

                          <ChevronRight
                            size={14}
                            className={
                              isActive
                                ? mode.accent.softText
                                : "text-line-strong"
                            }
                          />
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}

// ==========================================
// LAYOUT
// ==========================================

export default function WorkerLayout() {
  const { pathname } = useLocation();
  const mode = modes[getMode(pathname)];

  return (
    <div className="min-h-screen bg-surface-page text-[13px]">
      <Navbar />

      <MobileNav mode={mode} />

      <div className="mx-auto flex max-w-[1600px] gap-4 px-3 py-3 sm:px-6 sm:py-4 lg:px-8">
        <Sidebar mode={mode} />

        <main className="min-w-0 flex-1">
          <Suspense fallback={<RouteLoading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}