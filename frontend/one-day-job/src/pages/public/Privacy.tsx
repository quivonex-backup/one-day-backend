import LegalPage, {
  type LegalSection,
} from "../../components/common/LegalPage";

const sections: LegalSection[] = [
  {
    title: "Who this policy covers",
    paragraphs: [
      "This Privacy Policy explains how OneDayWork handles information when you browse the website or use worker and contractor features. It should be read together with our Terms & Conditions.",
      "The information handled depends on which features you use and what details you choose or are required to provide.",
    ],
  },
  {
    title: "Information you provide",
    bullets: [
      "Account and verification details, such as your email address or mobile number.",
      "Profile information, such as your name, photo, location, skills, work experience, expected wage and resume, if you add them.",
      "Job information you post, including role details, location, pay, requirements and business details.",
      "Application information you submit, including the details and documents you choose to share with a contractor.",
      "Messages or enquiry details you enter when using a contact or support feature.",
      "Plan and transaction details needed to manage a purchase, such as plan selection and payment status.",
    ],
  },
  {
    title: "Information collected through use",
    paragraphs: [
      "The platform and your browser may store information needed for sign-in and basic preferences. For example, the website uses browser storage for session information, saved jobs, recent searches and first-use guidance settings.",
      "Our systems may also process technical and activity information associated with requests, such as timestamps and platform events, to operate the service, diagnose problems and help protect accounts. The exact information available can depend on your browser, device and configuration.",
    ],
  },
  {
    title: "How information is used",
    bullets: [
      "To create and secure accounts, verify contact details and support sign-in.",
      "To display profiles and job listings, and operate search and discovery features.",
      "To send and manage job applications, hiring status updates and platform notifications.",
      "To provide the worker and contractor dashboards and related account features.",
      "To process plan purchases, confirm payment status and maintain transaction records where applicable.",
      "To respond to support requests, troubleshoot errors, prevent misuse and meet legal obligations.",
    ],
  },
  {
    title: "When information is shared",
    paragraphs: [
      "OneDayWork shares information when needed to provide the feature you use. For example, when you apply for a job, application details and the profile information associated with that application may be made available to the contractor responsible for that job. Job details posted by contractors are shown to people who can access job listings.",
      "We may use service providers to support functions such as hosting, communications, security or payment processing. These providers process information as needed to provide their services and may have their own privacy notices.",
      "Information may also be disclosed where required by law, to respond to valid legal requests, or to protect users, the platform and their rights. We do not describe profile or application information as public unless the feature displays it publicly.",
    ],
  },
  {
    title: "Payments and external services",
    paragraphs: [
      "If you purchase a plan, payment processing may be handled by a third-party payment provider. That provider may collect and process payment information under its own terms and privacy policy. OneDayWork may receive information such as the selected plan, payment status and transaction identifiers to manage your subscription.",
      "Links to external websites and integrations are governed by the privacy practices of the relevant third party. Review their notices before using those services.",
    ],
  },
  {
    title: "Retention and security",
    paragraphs: [
      "Information is retained for as long as needed to operate the platform, maintain account and transaction records, resolve disputes, enforce our terms or meet legal requirements. Retention periods may differ by information type and applicable law.",
      "We use measures intended to protect information, but no website, transmission or storage method can be guaranteed completely secure. Protect your sign-in details and avoid sharing verification codes.",
    ],
  },
  {
    title: "Your choices and requests",
    paragraphs: [
      "You can review and update some profile information through your account. You may choose what optional profile details to add, though leaving out information can limit some platform features.",
      "Depending on your location, applicable law may give you rights to request access to, correction of or deletion of certain personal information, or to object to or restrict some processing. Requests may be subject to identity checks, legal exceptions and record-retention requirements.",
    ],
  },
  {
    title: "Children’s privacy",
    paragraphs: [
      "OneDayWork is intended for people who are legally able to use the work-related services offered in their location. We do not knowingly seek personal information from children in violation of applicable law. If you believe a child has provided information improperly, use an available support channel to raise the concern.",
    ],
  },
  {
    title: "Policy updates and questions",
    paragraphs: [
      "We may update this policy to reflect changes to platform features or legal requirements. The latest version and update date will appear on this page. Please review it periodically.",
      "If you have a privacy question or request, use an available OneDayWork support channel. We may need to verify your identity before acting on a request.",
    ],
  },
];

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      accentTitle="and your information."
      description="A clear overview of the information used to run your account, profiles, job listings and applications on OneDayWork."
      sections={sections}
      otherPolicy="/terms"
      otherPolicyLabel="Terms & Conditions"
    />
  );
}
