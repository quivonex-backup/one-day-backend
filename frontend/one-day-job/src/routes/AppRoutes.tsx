import { lazy, Suspense } from "react";

import {
  Navigate,
  Route,
  Routes,
  useSearchParams,
} from "react-router";

import ProtectedRoute from "./ProtectedRoute";

import PublicLayout from "../layouts/PublicLayout";
import WorkerLayout from "../layouts/WorkerLayout";
import ContractorLayout from "../layouts/ContractorLayout";

import RouteLoading from "../components/common/RouteLoading";
import SEO from "../components/common/SEO";

// ==========================================
// GLOBAL ERROR PAGE
// ==========================================

const NotFound = lazy(
  () => import("../pages/public/NotFound"),
);

// ==========================================
// PUBLIC PAGES
// ==========================================

const Home = lazy(
  () => import("../pages/public/Home"),
);

const FindJobs = lazy(
  () => import("../pages/public/FindJobs"),
);

const FindWorkers = lazy(
  () => import("../pages/public/FindWorkers"),
);

const JobDetails = lazy(
  () => import("../pages/public/JobDetails"),
);

const HowItWorks = lazy(
  () => import("../pages/public/HowItWorks"),
);

const About = lazy(
  () => import("../pages/public/About"),
);

const Contact = lazy(
  () => import("../pages/public/Contact"),
);

const Plans = lazy(
  () => import("../pages/public/Plans"),
);

const FAQ = lazy(
  () => import("../pages/public/FAQ"),
);

const Privacy = lazy(
  () => import("../pages/public/Privacy"),
);

const Terms = lazy(
  () => import("../pages/public/Terms"),
);

// ==========================================
// SHARED USER PROFILE
// ==========================================

const Profile = lazy(
  () => import("../pages/public/Profile"),
);

const Settings = lazy(
  () => import("../pages/public/Settings"),
);

// ==========================================
// AUTHENTICATION
// ==========================================

const Login = lazy(
  () => import("../pages/auth/Login"),
);

const Register = lazy(
  () => import("../pages/auth/Register"),
);

const VerifyOTP = lazy(
  () => import("../pages/auth/VerifyOTP"),
);

const RegisterVerify = lazy(
  () => import("../pages/auth/RegisterVerify"),
);

const ForgotPassword = lazy(
  () => import("../pages/auth/ForgotPassword"),
);

// ==========================================
// WORKER PAGES
// ==========================================

const WorkerDashboard = lazy(
  () => import("../pages/worker/Dashboard"),
);

const WorkerSkills = lazy(
  () => import("../pages/worker/Skills"),
);

const MyApplications = lazy(
  () => import("../pages/worker/MyApplications"),
);

const MyJobs = lazy(
  () => import("../pages/worker/MyJobs"),
);

const RecommendedJobs = lazy(
  () => import("../pages/worker/RecommendedJobs"),
);

// ==========================================
// SHARED PAGES
// ==========================================

const Notifications = lazy(
  () => import("../pages/worker/Notifications"),
);

const Reviews = lazy(
  () => import("../pages/worker/Reviews"),
);

const Subscriptions = lazy(
  () => import("../pages/contractor/Subscriptions"),
);

const Wallet = lazy(
  () => import("../pages/contractor/Wallet"),
);

// ==========================================
// CONTRACTOR PAGES
// ==========================================

const ContractorDashboard = lazy(
  () => import("../pages/contractor/Dashboard"),
);

const PostJob = lazy(
  () => import("../pages/contractor/PostJob"),
);

const ManageJobs = lazy(
  () => import("../pages/contractor/ManageJobs"),
);

const Applicants = lazy(
  () => import("../pages/contractor/Applicants"),
);

const Hiring = lazy(
  () => import("../pages/contractor/Hiring"),
);

const Payments = lazy(
  () => import("../pages/contractor/Payments"),
);

// ==========================================
// OTP VERIFICATION
// ==========================================

function VerifyPage() {
  const [params] = useSearchParams();

  return params.get("purpose") === "registration" ? (
    <RegisterVerify />
  ) : (
    <VerifyOTP />
  );
}

// ==========================================
// APPLICATION ROUTES
// ==========================================

export default function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>

        {/* ==========================================
            PUBLIC PAGES
        ========================================== */}

        <Route element={<PublicLayout />}>
          <Route
            path="/"
            element={<Home />}
          />

          {/* Keep /find-jobs because /jobs/ belongs to Django backend APIs. */}

          <Route
            path="/find-jobs"
            element={<FindJobs />}
          />

          <Route
            path="/hire-workers"
            element={<FindWorkers />}
          />

          {/* Keep /job/:slug because /jobs/ belongs to Django backend APIs. */}

          <Route
            path="/job/:slug"
            element={<JobDetails />}
          />

          <Route
            path="/how-it-works"
            element={<HowItWorks />}
          />

          <Route
            path="/about"
            element={<About />}
          />

          <Route
            path="/contact"
            element={<Contact />}
          />

          <Route
            path="/plans"
            element={<Plans />}
          />

          <Route
            path="/faqs"
            element={<FAQ />}
          />

          <Route
            path="/privacy"
            element={<><SEO title="Privacy Policy" description="Read the One Day Job privacy policy." canonicalPath="/privacy" /><Privacy /></>}
          />

          <Route
            path="/terms"
            element={<><SEO title="Terms and Conditions" description="Read the terms and conditions for using One Day Job." canonicalPath="/terms" /><Terms /></>}
          />

          {/* ==========================================
              LEGACY PUBLIC URL REDIRECTS
          ========================================== */}

          <Route
            path="/find-workers"
            element={
              <Navigate
                replace
                to="/hire-workers"
              />
            }
          />

          <Route
            path="/faq"
            element={
              <Navigate
                replace
                to="/faqs"
              />
            }
          />

          {/* ==========================================
              AUTHENTICATION
          ========================================== */}

          <Route
            path="/login"
            element={<> <SEO title="Login" noIndex /> <Login /> </>}
          />

          <Route
            path="/register"
            element={<> <SEO title="Register" noIndex /> <Register /> </>}
          />

          <Route
            path="/verify-otp"
            element={<> <SEO title="Verify OTP" noIndex /> <VerifyPage /> </>}
          />

          <Route
            path="/forgot-password"
            element={<> <SEO title="Forgot Password" noIndex /> <ForgotPassword /> </>}
          />

          {/* ==========================================
              SHARED USER PROFILE
          ========================================== */}

          <Route element={<ProtectedRoute />}>
            <Route
              path="/profile"
              element={<> <SEO title="My Profile" noIndex /> <Profile /> </>}
            />
            <Route
              path="/settings"
              element={<> <SEO title="Settings" noIndex /> <Settings /> </>}
            />
          </Route>

          {/* Public page not found with navbar and footer */}

          <Route
            path="*"
            element={<> <SEO title="Page Not Found" noIndex /> <NotFound /> </>}
          />
        </Route>

        {/* ==========================================
            AUTHENTICATED USER FEATURES
        ========================================== */}

        <Route element={<ProtectedRoute />}>

          {/* ==========================================
              WORKER PANEL
          ========================================== */}

          <Route
            path="/worker"
            element={<> <SEO title="Worker Dashboard" noIndex /> <WorkerLayout /> </>}
          >
            <Route
              index
              element={<WorkerDashboard />}
            />

            <Route
              path="skills"
              element={<WorkerSkills />}
            />

            <Route
              path="profile"
              element={<Profile />}
            />

            <Route
              path="applications"
              element={<MyApplications />}
            />

            <Route
              path="my-jobs"
              element={<MyJobs />}
            />

            <Route
              path="notifications"
              element={<Notifications />}
            />

            <Route
              path="recommended-jobs"
              element={<RecommendedJobs />}
            />

            <Route
              path="subscriptions"
              element={<Subscriptions />}
            />

            <Route
              path="wallet"
              element={<Wallet />}
            />

            <Route
              path="reviews"
              element={<Reviews />}
            />

            {/* Worker page not found */}

            <Route
              path="*"
              element={<NotFound />}
            />
          </Route>

          {/* ==========================================
              CONTRACTOR PANEL
          ========================================== */}

          <Route
            path="/contractor"
            element={<> <SEO title="Contractor Dashboard" noIndex /> <ContractorLayout /> </>}
          >
            <Route
              index
              element={<ContractorDashboard />}
            />

            <Route
              path="post-job"
              element={<PostJob />}
            />

            <Route
              path="profile"
              element={<Profile />}
            />

            <Route
              path="manage-jobs"
              element={<ManageJobs />}
            />

            <Route
              path="applicants"
              element={<Applicants />}
            />

            <Route
              path="hiring"
              element={<Hiring />}
            />

            <Route
              path="notifications"
              element={<Notifications />}
            />

            <Route
              path="subscriptions"
              element={<Subscriptions />}
            />

            <Route
              path="payments"
              element={<Payments />}
            />

            <Route
              path="wallet"
              element={<Wallet />}
            />

            <Route
              path="reviews"
              element={<Reviews />}
            />

            {/* Contractor page not found */}

            <Route
              path="*"
              element={<NotFound />}
            />
          </Route>
        </Route>

      </Routes>
    </Suspense>
  );
}