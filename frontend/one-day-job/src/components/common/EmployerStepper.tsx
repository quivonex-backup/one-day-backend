import { Link, useLocation } from "react-router";
import { Building2, PlusCircle, BriefcaseBusiness, Search, ClipboardList, UserCheck, LockKeyhole, Crown, Wallet, CreditCard, Star, Settings } from "lucide-react";

const steps = [
  { title: "Company Profile", path: "/contractor/profile", icon: Building2 },
  { title: "Post Job", path: "/contractor/post-job", icon: PlusCircle },
  { title: "Manage Jobs", path: "/contractor/manage-jobs", icon: BriefcaseBusiness },
  { title: "Find Workers", path: "/contractor/find-workers", icon: Search },
  { title: "Applicants", path: "/contractor/applicants", icon: ClipboardList },
  { title: "Hiring", path: "/contractor/hiring", icon: UserCheck },
  { title: "Contact Unlocks", path: "/contractor/contact-unlocks", icon: LockKeyhole },
  { title: "Subscriptions", path: "/contractor/subscriptions", icon: Crown },
  { title: "Wallet", path: "/contractor/wallet", icon: Wallet },
  { title: "Payments", path: "/contractor/payments", icon: CreditCard },
  { title: "Reviews", path: "/contractor/reviews", icon: Star },
  { title: "Settings", path: "/contractor/settings", icon: Settings },
] as const;

export default function EmployerStepper() {
  const { pathname } = useLocation();
  return (
    <section aria-label="Employer navigation" className="w-full bg-white">
      <div className="mb-1 flex items-center justify-between"><h2 className="text-sm font-bold text-[#10264B]">Recruiter Steps</h2><span className="text-xs font-semibold text-blue-700">Manage Hiring</span></div>
      <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full w-full rounded-full bg-blue-600" /></div>
      <div className="overflow-x-auto pb-1"><div className="flex min-w-[1250px] items-start">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const active = pathname === step.path || pathname.startsWith(`${step.path}/`);
          return <div key={step.path} className="relative flex min-w-0 flex-1 flex-col items-center">
            {index < steps.length - 1 && <div aria-hidden="true" className="absolute left-1/2 right-[-50%] top-[43px] h-0.5 bg-slate-200" />}
            <Link to={step.path} aria-current={active ? "step" : undefined} className="relative z-10 flex w-full flex-col items-center gap-1 px-1 text-center">
              <span className={`flex h-7 items-end justify-center text-[10px] font-semibold ${active ? "text-blue-700" : "text-slate-600"}`}>{step.title}</span>
              <span className={`flex h-8 w-8 items-center justify-center rounded-full border-[3px] ${active ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-300 bg-white text-slate-500"}`}><Icon size={16}/></span>
            </Link>
          </div>;
        })}
      </div></div>
    </section>
  );
}
