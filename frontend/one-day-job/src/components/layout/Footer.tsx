import { Link } from "react-router";

import {
  ArrowRight,
  Mail,
  MapPin,
  Phone,
  BriefcaseBusiness,
  ShieldCheck,
} from "lucide-react";

const footerSections = [
  {
    title: "Explore",
    links: [
      {
        label: "Find Local Jobs",
        path: "/find-jobs",
      },
      {
        label: "Hire Local Workers",
        path: "/hire-workers",
      },
      {
        label: "How It Works",
        path: "/how-it-works",
      },
      {
        label: "Job Posting Plans",
        path: "/plans",
      },
    ],
  },
  {
    title: "Company",
    links: [
      {
        label: "About Us",
        path: "/about",
      },
      {
        label: "Contact Us",
        path: "/contact",
      },
      {
        label: "FAQs",
        path: "/faqs",
      },
    ],
  },
  {
    title: "Support & Legal",
    links: [
      {
        label: "Help & Support",
        path: "/contact",
      },
      {
        label: "Privacy Policy",
        path: "/privacy",
      },
      {
        label: "Terms & Conditions",
        path: "/terms",
      },
    ],
  },
];

export default function Footer() {
  const currentYear = new Date().getFullYear();

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "smooth",
    });
  };

  return (
    <footer className="relative overflow-hidden bg-brand-dark text-white">
      {/* Decorative background */}
      <div className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full bg-brand-primary/20 blur-3xl" />

      <div className="pointer-events-none absolute -left-24 bottom-24 h-64 w-64 rounded-full bg-brand-orange/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">

        {/* Call to action section */}
        <div className="border-b border-white/15 py-3 sm:py-7 lg:py-9">
          <div className="flex flex-col gap-2.5 rounded-xl border border-white/15 bg-brand-primary/20 p-3 sm:gap-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between lg:p-7">

            <div className="min-w-0 max-w-xl">
              <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-brand-orange/15 px-3 py-1 text-[11px] font-semibold text-orange-200 sm:mb-3 sm:py-1.5">
                <BriefcaseBusiness size={13} />
                One Day Job Platform
              </span>

              <h2 className="text-base font-bold leading-snug sm:text-xl lg:text-2xl">
                Find Local Work. Hire Skilled Workers.

                <span className="mt-1 block text-brand-orange">
                  Daily Work Opportunities.
                </span>
              </h2>

              <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-brand-light/90 sm:mt-2.5 sm:text-[13px]">
                Find daily wage jobs or hire local workers in Pune, Satara
                and across Maharashtra. Explore flexible work opportunities
                with One Day Job.
              </p>
            </div>

            {/* CTA buttons */}
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:gap-3">

              <Link
                to="/find-jobs"
                onClick={scrollToTop}
                className="inline-flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-brand-primary px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover sm:min-h-10 sm:px-5 sm:py-2.5 sm:text-[13px]"
              >
                Find Local Jobs
                <ArrowRight size={15} className="shrink-0" />
              </Link>

              <Link
                to="/hire-workers"
                onClick={scrollToTop}
                className="inline-flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-brand-orange px-3 py-2 text-xs font-semibold text-white sm:min-h-10 sm:px-5 sm:py-2.5 sm:text-[13px]"
              >
                Hire Workers
                <ArrowRight size={15} className="shrink-0" />
              </Link>

            </div>
          </div>
        </div>

        {/* Main footer content */}
        <div className="grid grid-cols-3 gap-x-2 gap-y-3 py-3 sm:gap-x-6 sm:gap-y-7 sm:py-8 lg:grid-cols-5 lg:gap-x-8 lg:py-10">

          {/* Brand information */}
          <div className="col-span-3 lg:col-span-2">
            <Link
              to="/"
              onClick={scrollToTop}
              aria-label="One Day Job Home"
              className="inline-flex max-w-full items-center justify-center overflow-hidden rounded-lg bg-white p-1"
            >
              <img
                src={`${import.meta.env.BASE_URL}images/one-day-job-logo.png`}
                alt="One Day Job – Daily Work. Verified. Local."
                className="h-[56px] w-[140px] max-w-full object-contain sm:h-[88px] sm:w-[200px] sm:object-fill"
              />
            </Link>

            <p className="mt-2 max-w-md text-xs leading-relaxed text-brand-light/85 sm:mt-3 sm:text-[13px]">
              One Day Job connects skilled workers and employers through
              simple, local job opportunities across Maharashtra. Find daily
              work, apply for jobs and manage local hiring.
            </p>
          </div>

          {/* Compact footer navigation */}
          {footerSections.map((section) => (
            <nav
              key={section.title}
              aria-label={section.title}
              className="min-w-0 space-y-1.5 sm:space-y-3"
            >
              <div>
                <h3 className="text-[10px] font-semibold uppercase leading-4 tracking-normal text-white sm:text-[13px] sm:tracking-wide">
                  {section.title}
                </h3>

                <div className="mt-1 h-0.5 w-6 rounded-full bg-brand-orange sm:mt-2 sm:w-8" />
              </div>

              <ul className="space-y-0.5 sm:space-y-2">
                {section.links.map((item) => (
                  <li key={`${item.label}-${item.path}`}>
                    <Link
                      to={item.path}
                      onClick={scrollToTop}
                      className="group flex min-h-6 items-start gap-1 py-0.5 text-[11px] leading-4 text-brand-light/85 transition-colors hover:text-orange-200 sm:inline-flex sm:min-h-7 sm:items-center sm:gap-1.5 sm:py-0 sm:text-[13px] sm:leading-relaxed"
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-orange sm:mt-0" />

                      <span className="min-w-0 break-words transition-transform duration-150 group-hover:translate-x-0.5">
                        {item.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Contact and support information */}
        <div className="grid grid-cols-2 gap-x-2 gap-y-2 border-t border-white/15 py-3 sm:gap-3 sm:py-4 lg:grid-cols-4">

          <div className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-brand-light/85 sm:gap-2 sm:text-xs">
            <MapPin
              size={16}
              className="shrink-0 text-brand-orange"
            />

            <span>Pune, Maharashtra, India</span>
          </div>

          <Link
            to="/contact"
            onClick={scrollToTop}
            className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-brand-light/85 transition-colors hover:text-orange-200 sm:gap-2 sm:text-xs"
          >
            <Mail
              size={16}
              className="shrink-0 text-brand-orange"
            />

            <span>Contact our support team</span>
          </Link>

          <Link
            to="/contact"
            onClick={scrollToTop}
            className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-brand-light/85 transition-colors hover:text-orange-200 sm:gap-2 sm:text-xs"
          >
            <Phone
              size={16}
              className="shrink-0 text-brand-orange"
            />

            <span>Get Help &amp; Support</span>
          </Link>

          <div className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-brand-light/85 sm:gap-2 sm:text-xs">
            <ShieldCheck
              size={16}
              className="shrink-0 text-green-300"
            />

            <span>Privacy-focused local hiring</span>
          </div>

        </div>

        {/* Copyright and company information */}
        <div className="relative flex flex-col items-center gap-1.5 border-t border-white/15 py-2.5 sm:gap-3 sm:py-4 lg:grid lg:grid-cols-3 lg:gap-4">

          <p className="text-center text-[11px] leading-relaxed text-brand-light/80 lg:text-left">
            © {currentYear} One Day Job. All Rights Reserved.
          </p>

          <a
            href="https://www.quivonex.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-center text-[11px] leading-relaxed text-brand-light/80 transition-colors hover:text-orange-200 lg:col-start-2 lg:justify-self-center"
          >
            Powered by{" "}
            <span className="font-semibold text-brand-orange">
              Quivonex Solutions Pvt. Ltd.
            </span>
          </a>

        </div>
      </div>

      {/* Brand accent line */}
      <div className="h-[3px] w-full bg-linear-to-r from-brand-primary via-brand-orange to-brand-primary" />
    </footer>
  );
}