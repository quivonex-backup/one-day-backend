import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router";

import {
  Bell,
  BriefcaseBusiness,
  Lightbulb,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";

import authService, {
  AUTH_CHANGED,
} from "../../services/authService";
import GoogleLangSwitcher from "../common/GoogleLangSwitcher";
import notificationsService, {
  UNREAD_NOTIFICATION_COUNT_CHANGED,
} from "../../services/notificationsService";
import profileService, {
  type UserProfile,
} from "../../services/profileService";
import NumericValue from "../common/NumericValue";

interface AuthSession {
  isLoggedIn: boolean;
  email: string;
  mobile: string;
}

type ActiveRole = "worker" | "contractor";

const ACTIVE_ROLE_KEY = "active_role";

function readAuthSession(): AuthSession {
  return {
    isLoggedIn: authService.isLoggedIn(),
    email: sessionStorage.getItem("user_email") || "",
    mobile: sessionStorage.getItem("user_mobile") || "",
  };
}

function readStoredRole(): ActiveRole {
  try {
    return sessionStorage.getItem(ACTIVE_ROLE_KEY) === "contractor"
      ? "contractor"
      : "worker";
  } catch {
    return "worker";
  }
}

// Colour themes for each role. Worker = blue, Contractor = orange.
const roleThemes = {
  worker: {
    accountButton:
      "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100",
    avatar: "bg-blue-600",
    badge: "bg-blue-100 text-blue-700",
    iconButton: "bg-blue-50 text-blue-700 hover:bg-blue-100",
    iconButtonActive: "bg-blue-100 text-blue-700",
    navActive: "text-blue-700",
    navHover: "hover:text-blue-600",
    menuHover: "hover:bg-blue-50 hover:text-blue-700",
    searchBorder: "border-blue-200",
    searchIcon: "text-blue-600",
    searchSubmit: "bg-blue-600 hover:bg-blue-700",
    profileCard:
      "border-blue-200 text-blue-700 hover:bg-blue-50 focus-visible:outline-blue-600",
    profileCardIcon: "bg-blue-50",
    drawerLinkActive: "bg-blue-50 text-blue-700",
    drawerIconActive: "bg-blue-600 text-white",
    drawerChevronActive: "text-blue-600",
  },
  contractor: {
    accountButton:
      "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100",
    avatar: "bg-orange-500",
    badge: "bg-orange-100 text-orange-700",
    iconButton: "bg-orange-50 text-orange-700 hover:bg-orange-100",
    iconButtonActive: "bg-orange-100 text-orange-700",
    navActive: "text-orange-600",
    navHover: "hover:text-orange-500",
    menuHover: "hover:bg-orange-50 hover:text-orange-700",
    searchBorder: "border-orange-200",
    searchIcon: "text-orange-500",
    searchSubmit: "bg-orange-500 hover:bg-orange-600",
    profileCard:
      "border-orange-200 text-orange-700 hover:bg-orange-50 focus-visible:outline-orange-500",
    profileCardIcon: "bg-orange-50",
    drawerLinkActive: "bg-orange-50 text-orange-700",
    drawerIconActive: "bg-orange-500 text-white",
    drawerChevronActive: "text-orange-500",
  },
} as const;

const publicLinks = [
  {
    to: "/find-jobs",
    label: "Find Jobs",
    icon: BriefcaseBusiness,
    description: "Find local daily wage jobs by skill and location, then open a listing to apply.",
  },
  {
    to: "/how-it-works",
    label: "How It Works",
    icon: Lightbulb,
    description: "Learn how to find daily wage work or hire local workers with One Day Job.",
  },
  {
    to: "/about",
    label: "About",
    icon: UserRound,
    description: "Learn about One Day Job and local work opportunities across Maharashtra.",
  },
  {
    to: "/contact",
    label: "Contact",
    icon: Bell,
    description: "Explore One Day Job support for jobs, hiring and account access.",
  },
];

// Shared language switcher styling: same height as the other header buttons.
const langSwitcherClasses =
  "[&>*]:!w-full [&>*]:!m-0 [&_select]:!w-full [&_select]:!h-10 [&_select]:!rounded-xl [&_button]:!w-full [&_button]:!h-10 [&_button]:!rounded-xl [&_button]:!px-2.5 [&_button]:whitespace-nowrap [&_button_span]:!max-w-none [&_button_span]:!text-clip [&_button_span]:!whitespace-nowrap [&_button_span]:!overflow-visible";

export default function Navbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // The active role decides the colour of the account box and related buttons.
  // It follows the dashboard you are in and is remembered on other pages.
  const [activeRole, setActiveRole] = useState<ActiveRole>(readStoredRole);

  useEffect(() => {
    let nextRole: ActiveRole | null = null;

    if (pathname === "/contractor" || pathname.startsWith("/contractor/")) {
      nextRole = "contractor";
    } else if (pathname === "/worker" || pathname.startsWith("/worker/")) {
      nextRole = "worker";
    }

    if (nextRole) {
      setActiveRole(nextRole);
      try {
        sessionStorage.setItem(ACTIVE_ROLE_KEY, nextRole);
      } catch {
        // Storage not available: colour still updates for this session.
      }
    }
  }, [pathname]);

  const isContractor = activeRole === "contractor";
  const theme = roleThemes[activeRole];

  const notificationsPath = isContractor
    ? "/contractor/notifications"
    : "/worker/notifications";

  const [auth, setAuth] =
    useState<AuthSession>(readAuthSession);
  const [userProfile, setUserProfile] =
    useState<Pick<UserProfile, "full_name" | "profile_picture" | "email"> | null>(null);

  const [desktopView, setDesktopView] = useState(() => window.matchMedia("(min-width: 1024px)").matches);

  const [mobileOpen, setMobileOpen] =
    useState(false);

  // Mobile menu UI only: drives the slide-in animation.
  const [drawerShown, setDrawerShown] =
    useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const drawerPanelRef = useRef<HTMLDivElement>(null);

  const [accountOpen, setAccountOpen] =
    useState(false);

  const accountDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountOpen) return;

    const handleOutsideClick = (event: PointerEvent) => {
      if (
        accountDropdownRef.current &&
        !accountDropdownRef.current.contains(event.target as Node)
      ) {
        setAccountOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountOpen(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [accountOpen]);

  const [searchOpen, setSearchOpen] =
    useState(false);

  const [searchText, setSearchText] =
    useState("");

  const [unreadNotificationCount, setUnreadNotificationCount] =
    useState(0);
  const [notificationCountError, setNotificationCountError] =
    useState("");

  useEffect(() => {
    const refreshAuth = () => {
      setAuth(readAuthSession());
    };

    window.addEventListener(
      AUTH_CHANGED,
      refreshAuth,
    );

    window.addEventListener(
      "storage",
      refreshAuth,
    );

    refreshAuth();

    return () => {
      window.removeEventListener(
        AUTH_CHANGED,
        refreshAuth,
      );

      window.removeEventListener(
        "storage",
        refreshAuth,
      );
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (!auth.isLoggedIn) {
      setUserProfile(null);
      return () => {
        active = false;
      };
    }

    profileService
      .getProfile()
      .then((profile) => {
        if (active) {
          setUserProfile({
            full_name: profile.full_name,
            profile_picture: profile.profile_picture,
            email: profile.email,
          });
        }
      })
      .catch(() => {
        if (active) setUserProfile(null);
      });

    return () => {
      active = false;
    };
  }, [auth.isLoggedIn]);

  useEffect(() => {
    let active = true;

    const loadUnreadCount = async () => {
      if (!auth.isLoggedIn) {
        setUnreadNotificationCount(0);
        setNotificationCountError("");
        return;
      }

      try {
        const count = await notificationsService.getUnreadCount();
        if (active) {
          setUnreadNotificationCount(count);
          setNotificationCountError("");
        }
      } catch (error: unknown) {
        if (active) {
          setNotificationCountError(
            error instanceof Error
              ? error.message
              : "Unable to load unread notification count.",
          );
        }
      }
    };

    const onCountChanged = (event: Event) => {
      if (event instanceof CustomEvent && Number.isInteger(event.detail)) {
        setUnreadNotificationCount(Math.max(0, event.detail as number));
        setNotificationCountError("");
      }
    };

    if (auth.isLoggedIn) {
      void loadUnreadCount();
      const interval = window.setInterval(() => {
        void loadUnreadCount();
      }, 180_000);

      window.addEventListener("focus", loadUnreadCount);
      window.addEventListener(
        UNREAD_NOTIFICATION_COUNT_CHANGED,
        onCountChanged,
      );

      return () => {
        active = false;
        window.clearInterval(interval);
        window.removeEventListener("focus", loadUnreadCount);
        window.removeEventListener(
          UNREAD_NOTIFICATION_COUNT_CHANGED,
          onCountChanged,
        );
      };
    }

    setUnreadNotificationCount(0);
    setNotificationCountError("");

    return () => {
      active = false;
    };
  }, [auth.isLoggedIn, pathname]);

  // ------------------------------------------
  // MOBILE MENU BEHAVIOUR (design only)
  // ------------------------------------------

  // Close the mobile menu whenever the page changes.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // While the menu is open: slide it in, lock page scroll, close on Escape,
  // keep Tab focus inside the menu, and return focus to the button on close.
  useEffect(() => {
    if (!mobileOpen) {
      setDrawerShown(false);
      return;
    }

    const frame = window.requestAnimationFrame(() => setDrawerShown(true));

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    drawerCloseRef.current?.focus();

    const trigger = menuButtonRef.current;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        return;
      }

      if (event.key !== "Tab" || !drawerPanelRef.current) return;

      const focusable = drawerPanelRef.current.querySelectorAll<HTMLElement>(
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
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [mobileOpen]);

  // Close the mobile menu automatically if the screen grows to desktop size.
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      setDesktopView(event.matches);
      if (event.matches) setMobileOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const closeMenus = () => {
    setMobileOpen(false);
    setAccountOpen(false);
    setSearchOpen(false);
  };

  const handleLogout = async () => {
    await authService.logout();

    // Reset the role colour back to the default for the next login.
    setActiveRole("worker");
    try {
      sessionStorage.removeItem(ACTIVE_ROLE_KEY);
    } catch {
      // ignore
    }

    setAuth(readAuthSession());
    closeMenus();

    navigate("/", { replace: true });
  };

  const handleSearch = (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const keyword = searchText.trim();

    if (!keyword) return;

    closeMenus();

    navigate(
      `/find-jobs?search=${encodeURIComponent(
        keyword,
      )}`,
    );
  };

  const userIdentifier =
    auth.email || auth.mobile || "My Account";
  const accountName = userProfile?.full_name?.trim() || userIdentifier;

  return (
    <header className="sticky top-0 z-50 w-full overflow-x-clip border-b border-slate-200 bg-white shadow-sm">
      {/*
        TOP BAR
        Flex layout: logo takes its own width, right buttons take theirs,
        and the nav fills the free space between them with the links
        centered inside it.
      */}
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-2.5 sm:h-16 sm:gap-4 sm:px-6 lg:gap-6">
        {/* LEFT: logo */}
        <Link
          to="/"
          onClick={closeMenus}
          className="flex min-w-0 flex-1 items-center lg:flex-none"
          aria-label="One Day Job home"
        >
          <img
            src={`${import.meta.env.BASE_URL}images/one-day-job-logo.png`}
            alt="One Day Job – Daily Work. Verified. Local."
            className="h-12 w-auto max-w-full object-contain sm:h-14"
          />
        </Link>

        {/* CENTER: main links (desktop only).
            lg:pl-10 xl:pl-14 nudges the links to the right. Change these
            numbers to move them more or less. */}
           <nav className="hidden min-w-0 flex-1 items-center justify-center gap-6 lg:flex lg:pl-24 xl:gap-8 xl:pl-32">
          {publicLinks.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                data-first-use-guide={`public:${item.to}`}
                data-first-use-title={item.label}
                data-first-use-description={item.description}
                className={({ isActive }) =>
                  `inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap text-sm font-bold leading-none transition ${
                    isActive
                      ? theme.navActive
                      : `text-slate-700 ${theme.navHover}`
                  }`
                }
              >
                <Icon size={17} className="block shrink-0" />
                <span className="leading-none">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* RIGHT: language, search, notifications, account */}
        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          {desktopView && (
            <div
              className={`flex h-10 w-[112px] shrink-0 items-center xl:w-[120px] ${langSwitcherClasses}`}
            >
              <GoogleLangSwitcher />
            </div>
          )}

          <button
            type="button"
            aria-label="Search jobs"
            aria-expanded={searchOpen}
            data-first-use-guide="navbar:search"
            data-first-use-title="Search jobs"
            data-first-use-description="Search local jobs by skill or keyword."
            onClick={() =>
              setSearchOpen((previous) => !previous)
            }
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${theme.iconButton}`}
          >
            <Search size={17} />
          </button>

          {auth.isLoggedIn && (
            <NavLink
              to={notificationsPath}
              onClick={closeMenus}
              data-first-use-guide="navbar:notifications"
              data-first-use-title="Notifications"
              data-first-use-description="See updates about applications, jobs, and account activity."
              aria-label={
                unreadNotificationCount > 0
                  ? `Notifications, ${unreadNotificationCount} unread`
                  : "Notifications"
              }
              title={
                notificationCountError
                  ? `Notifications. ${notificationCountError}`
                  : "Notifications"
              }
              className={({ isActive }) =>
                `relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
                  isActive ? theme.iconButtonActive : theme.iconButton
                }`
              }
            >
              <Bell size={17} />
              {unreadNotificationCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-red-600 px-1 text-[9px] font-extrabold leading-none text-white shadow-sm sm:h-[18px] sm:min-w-[18px] sm:text-[10px]"
                >
                  <NumericValue>
                    {unreadNotificationCount > 99
                      ? "99+"
                      : unreadNotificationCount}
                  </NumericValue>
                </span>
              )}
            </NavLink>
          )}

          {auth.isLoggedIn ? (
            <div
              ref={accountDropdownRef}
              className="relative hidden lg:block"
            >
              <button
                type="button"
                data-first-use-guide="navbar:account"
                data-first-use-title="My Account"
                data-first-use-description="Open your profile or switch between the worker and contractor dashboards."
                onClick={() =>
                  setAccountOpen((previous) => !previous)
                }
                aria-expanded={accountOpen}
                className={`flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-bold transition-colors ${theme.accountButton}`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full text-white ${theme.avatar}`}
                >
                  {userProfile?.profile_picture ? (
                    <img
                      src={userProfile.profile_picture}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserRound size={16} />
                  )}
                </span>

                <span className="max-w-36 truncate">{accountName}</span>
                <ChevronDown
                  size={15}
                  className={`transition-transform ${
                    accountOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {accountOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="border-b border-slate-100 bg-slate-50 p-4">
                    <p className="truncate font-bold text-slate-900">
                      {accountName}
                    </p>

                    <p className="mt-1 truncate text-xs text-slate-500">
                      {userIdentifier}
                    </p>

                    <span
                      className={`mt-2 inline-block rounded-full px-2 py-1 text-[10px] font-bold ${theme.badge}`}
                    >
                      {isContractor ? "Post Jobs Mode" : "Find Jobs Mode"}
                    </span>
                  </div>

                  <div className="p-2">
                    <Link
                      to="/profile"
                      onClick={closeMenus}
                      data-first-use-guide="navbar:profile"
                      data-first-use-title="My Profile"
                      data-first-use-description="Review and update your personal details and resume."
                      className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 ${theme.menuHover}`}
                    >
                      <UserRound size={18} />
                      My Profile
                    </Link>

                    <Link
                      to="/worker"
                      onClick={closeMenus}
                      data-first-use-guide="navbar:worker-dashboard"
                      data-first-use-title="Find Jobs Dashboard"
                      data-first-use-description="Track your worker activity, applications, and work."
                      className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <BriefcaseBusiness size={18} />
                      Find Jobs Dashboard
                    </Link>

                    <Link
                      to="/contractor"
                      onClick={closeMenus}
                      data-first-use-guide="navbar:contractor-dashboard"
                      data-first-use-title="Post Jobs Dashboard"
                      data-first-use-description="Manage your job posts and hiring activity."
                      className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-orange-50 hover:text-orange-700"
                    >
                      <PlusCircle size={18} />
                      Post Jobs Dashboard
                    </Link>

                    <Link
                      to="/settings"
                      onClick={closeMenus}
                      className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <ShieldCheck size={18} />
                      Settings
                    </Link>

                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      <LogOut size={18} />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                to="/login"
                className="flex h-10 items-center rounded-xl border border-blue-600 px-4 text-sm font-bold text-blue-700 hover:bg-blue-50"
              >
                Login
              </Link>

              <Link
                to="/register"
                className="flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700"
              >
                Get Started
              </Link>
            </div>
          )}

          <button
            ref={menuButtonRef}
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label={auth.isLoggedIn ? "Open menu and My Profile" : "Open menu"}
            aria-haspopup="dialog"
            aria-expanded={mobileOpen}
          >
            <Menu size={23} />
          </button>
        </div>
      </div>

      {/* SEARCH PANEL (logic unchanged; friendlier on phones) */}
      {searchOpen && (
        <div className="border-t border-slate-100 bg-white px-3 py-3 sm:px-4">
          <form
            onSubmit={handleSearch}
            role="search"
            className={`mx-auto flex max-w-2xl items-center gap-2 rounded-xl border bg-slate-50 py-1.5 pl-3 pr-1.5 sm:gap-3 sm:py-2 sm:pl-4 sm:pr-2 ${theme.searchBorder}`}
          >
            <Search size={18} className={`shrink-0 ${theme.searchIcon}`} />

            <input
              value={searchText}
              onChange={(event) =>
                setSearchText(event.target.value)
              }
              autoFocus
              enterKeyHint="search"
              aria-label="Search jobs"
              placeholder="Search local jobs, e.g. helper, driver"
              className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none sm:text-sm"
            />

            <button
              type="submit"
              className={`shrink-0 rounded-lg px-4 py-2 text-sm font-bold text-white ${theme.searchSubmit}`}
            >
              Search
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 sm:hidden"
            >
              <X size={18} />
            </button>
          </form>
        </div>
      )}

      {/* MOBILE MENU: compact slide-in panel from the right (the section menu
          inside dashboards slides in from the left, so the two are easy to tell apart) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          {/* Dim background: tap to close */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            className={`absolute inset-0 bg-slate-900/50 transition-opacity duration-300 ${
              drawerShown ? "opacity-100" : "opacity-0"
            }`}
          />

          <div
            ref={drawerPanelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            className={`absolute inset-y-0 right-0 flex w-[92%] max-w-[360px] flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
              drawerShown ? "translate-x-0" : "translate-x-full"
            }`}
          >
            {/* Account header uses a neutral surface for both account modes. */}
            <div className="shrink-0 border-b border-slate-200 bg-slate-50 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {auth.isLoggedIn ? "My Account" : "Welcome"}
                </p>
                <button
                  ref={drawerCloseRef}
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <X size={22} />
                </button>
              </div>
              {auth.isLoggedIn ? (
                <>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-slate-200 text-slate-600 shadow-sm">
                      {userProfile?.profile_picture ? (
                        <img src={userProfile.profile_picture} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <UserRound size={30} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-base font-bold text-slate-900">{accountName}</p>
                      {accountName !== userIdentifier && (
                        <p className="mt-1 break-all text-xs leading-5 text-slate-600">{userIdentifier}</p>
                      )}
                    </div>
                  </div>
                  <Link
                    to="/profile"
                    onClick={closeMenus}
                    data-first-use-guide="navbar:profile"
                    data-first-use-title="My Profile"
                    data-first-use-description="Review and update your personal details and resume."
                    className={`mt-4 flex min-h-14 w-full items-center gap-3 rounded-xl border bg-white px-3 py-3 shadow-sm focus-visible:outline focus-visible:outline-2 ${theme.profileCard}`}
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${theme.profileCardIcon}`}><UserRound size={22} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold">My Profile</span>
                      <span className="mt-0.5 block text-xs text-slate-600">View &amp; update your details</span>
                    </span>
                    <ChevronRight size={20} className="shrink-0" />
                  </Link>
                  <Link
                    to="/settings"
                    onClick={closeMenus}
                    className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-700 shadow-sm"
                  >
                    <ShieldCheck size={19} className="shrink-0 text-slate-500" />
                    <span className="flex-1">Settings</span>
                    <ChevronRight size={18} className="shrink-0" />
                  </Link>
                </>
              ) : (
                <>
                  <p className="text-sm leading-5 text-slate-600">Log in to apply for local jobs or post your own.</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Link to="/login" onClick={closeMenus} className="rounded-xl border border-blue-200 bg-white px-3 py-3 text-center text-sm font-bold text-blue-700">Login</Link>
                    <Link to="/register" onClick={closeMenus} className="rounded-xl bg-blue-600 px-3 py-3 text-center text-sm font-bold text-white">Get Started</Link>
                  </div>
                </>
              )}
            </div>

            {/* SCROLLABLE BODY */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-3">
              <div className="mb-4 rounded-xl border border-slate-200 bg-white p-3">
                <p className="mb-2 text-xs font-bold text-slate-600">Language</p>
                {!desktopView && (
                  <div className={`flex h-10 w-full items-center ${langSwitcherClasses}`}>
                    <GoogleLangSwitcher />
                  </div>
                )}
              </div>
              {auth.isLoggedIn && (
                <>
                  <p className="px-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    My dashboards
                  </p>

                  <div className="mt-1.5 space-y-1.5">
                    <NavLink
                      to="/worker"
                      onClick={closeMenus}
                      data-first-use-guide="navbar:worker-dashboard"
                      data-first-use-title="Find Jobs Dashboard"
                      data-first-use-description="Track your worker activity, applications, and work."
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-xl border px-2.5 py-2.5 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${
                          isActive
                            ? "border-blue-200 bg-blue-50"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`
                      }
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                        <BriefcaseBusiness size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-bold leading-tight text-slate-900">
                          Find Jobs Dashboard
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-tight text-slate-500">
                          Applications, skills and work
                        </span>
                      </span>
                      <ChevronRight size={15} className="shrink-0 text-slate-300" />
                    </NavLink>

                    <NavLink
                      to="/contractor"
                      onClick={closeMenus}
                      data-first-use-guide="navbar:contractor-dashboard"
                      data-first-use-title="Post Jobs Dashboard"
                      data-first-use-description="Manage your job posts and hiring activity."
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-xl border px-2.5 py-2.5 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500 ${
                          isActive
                            ? "border-orange-200 bg-orange-50"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`
                      }
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500 text-white">
                        <PlusCircle size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-bold leading-tight text-slate-900">
                          Post Jobs Dashboard
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-tight text-slate-500">
                          Post jobs and manage applicants
                        </span>
                      </span>
                      <ChevronRight size={15} className="shrink-0 text-slate-300" />
                    </NavLink>
                  </div>
                </>
              )}

              <p
                className={`px-2 text-[10px] font-bold uppercase tracking-wide text-slate-400 ${
                  auth.isLoggedIn ? "mt-4" : ""
                }`}
              >
                Explore
              </p>

              <ul className="mt-1.5 space-y-0.5">
                {publicLinks.map((item) => {
                  const Icon = item.icon;

                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        onClick={closeMenus}
                        data-first-use-guide={`public:${item.to}`}
                        data-first-use-title={item.label}
                        data-first-use-description={item.description}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${
                            isActive
                              ? theme.drawerLinkActive
                              : "text-slate-700 hover:bg-slate-50"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                isActive
                                  ? theme.drawerIconActive
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              <Icon size={16} />
                            </span>

                            <span className="min-w-0 flex-1">{item.label}</span>

                            <ChevronRight
                              size={15}
                              className={
                                isActive
                                  ? theme.drawerChevronActive
                                  : "text-slate-300"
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

            {/* FOOTER: logout stays visible at the bottom */}
            {auth.isLoggedIn && (
              <div className="border-t border-slate-100 p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-[13px] font-bold text-red-600 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500"
                >
                  <LogOut size={16} />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}