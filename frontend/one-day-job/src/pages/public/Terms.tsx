import LegalPage, {
  type LegalSection,
} from "../../components/common/LegalPage";

const sections: LegalSection[] = [
  {
    title: "About these terms",
    paragraphs: [
      "These Terms & Conditions apply when you access or use OneDayWork, including its website and worker and contractor features. In these terms, “we”, “us” and “our” refer to the OneDayWork platform, and “you” means a person using the platform.",
      "By creating an account or using the platform, you agree to these terms and our Privacy Policy. If you do not agree, do not use the platform.",
    ],
  },
  {
    title: "What OneDayWork provides",
    paragraphs: [
      "OneDayWork provides online tools for workers to discover job listings and submit applications, and for contractors to post jobs and review applicants. A single account may support both activities, subject to the information and requirements shown in your account.",
      "The platform facilitates discovery and communication. Unless a separate written agreement says otherwise, OneDayWork is not the employer, does not employ workers on behalf of contractors, and is not a party to the work arrangement made between them.",
    ],
  },
  {
    title: "Accounts and account security",
    bullets: [
      "Provide accurate information and keep your profile reasonably up to date.",
      "Use only contact details that you are authorized to provide and access.",
      "Keep your sign-in and one-time verification codes private. You are responsible for activity carried out through your account, except where applicable law provides otherwise.",
      "Tell us through an available support channel if you believe someone has accessed your account without permission.",
    ],
  },
  {
    title: "Job listings and applications",
    paragraphs: [
      "Contractors are responsible for the accuracy, legality, pay, location, duties and requirements of their job listings. New job posts may require review and approval before they appear publicly. We may reject, remove or restrict a listing that appears incomplete, misleading, unlawful or inconsistent with these terms.",
      "Workers are responsible for reviewing a listing and providing accurate application information. Submitting an application does not guarantee an interview, selection, employment, payment or any particular outcome. Contractors are responsible for their hiring decisions and for agreeing work terms directly with workers.",
    ],
  },
  {
    title: "Acceptable use",
    paragraphs: [
      "Use the platform lawfully and respectfully. Do not misuse another person’s information, interfere with the platform, or misrepresent who you are or what work is offered.",
    ],
    bullets: [
      "Do not post fraudulent, unlawful, discriminatory or materially misleading content.",
      "Do not request or offer work that violates applicable labor, safety or other laws.",
      "Do not use the platform to harass, threaten, scam or discriminate against another person.",
      "Do not attempt to access accounts, data or platform systems without authorization.",
      "Do not upload content that you do not have the right to share or that contains malicious code.",
    ],
  },
  {
    title: "Plans, payments and third-party services",
    paragraphs: [
      "Where paid contractor plans are offered, the plan, price, validity, limits and payment terms displayed at the time of purchase apply. A purchase may be subject to payment-provider terms and processing. Review the displayed details before confirming payment.",
      "Payment processing may be provided by a third party. OneDayWork does not control third-party services and their separate terms and privacy notices may apply. Do not submit payment if the amount or plan details shown are incorrect.",
    ],
  },
  {
    title: "Content and platform availability",
    paragraphs: [
      "You retain rights you hold in content you submit. You allow OneDayWork to host, display and use that content as needed to operate the service—for example, to show a job listing or share application details with the relevant contractor.",
      "We work to keep the service available, but features may change, be interrupted or become unavailable. We may update, suspend or discontinue a feature where reasonably necessary, subject to applicable law.",
    ],
  },
  {
    title: "Suspension and termination",
    paragraphs: [
      "We may restrict or suspend access where we reasonably believe an account or listing violates these terms, creates a safety or security risk, or must be restricted by law. Where appropriate and legally permitted, we will provide an explanation and a way to raise a concern.",
      "You may stop using the platform at any time. Ending platform use does not automatically cancel a separate payment-provider arrangement or remove records that must be retained under applicable law.",
    ],
  },
  {
    title: "Disclaimers and liability",
    paragraphs: [
      "To the extent permitted by law, the platform is provided as available. We do not guarantee that a job listing is accurate, that a worker or contractor is suitable, or that a user will receive work, an applicant or payment. Users should verify relevant details and make their own decisions before entering a work arrangement.",
      "Nothing in these terms excludes or limits a right or liability that cannot lawfully be excluded or limited. To the extent permitted by law, OneDayWork is not responsible for indirect losses arising from a user’s independent dealings with another user or from temporary service unavailability.",
    ],
  },
  {
    title: "Changes and applicable law",
    paragraphs: [
      "We may update these terms as the platform changes or to reflect legal requirements. The latest version and its update date will be posted on this page. Continued use after an update takes effect means you accept the revised terms, where permitted by law.",
      "These terms are subject to applicable laws. Any mandatory consumer or user protections available to you under local law remain unaffected.",
    ],
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Terms & Conditions"
      accentTitle="for using OneDayWork."
      description="The rules and responsibilities that apply when you use OneDayWork to find work, post jobs or manage applications."
      sections={sections}
      otherPolicy="/privacy"
      otherPolicyLabel="Privacy Policy"
    />
  );
}
