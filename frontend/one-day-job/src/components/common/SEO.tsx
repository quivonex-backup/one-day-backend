import { Helmet } from "react-helmet-async";

interface SEOProps {
  title: string;
  description?: string;
  canonicalPath?: string;
  image?: string;
  type?: "website" | "article";
  noIndex?: boolean;
  structuredData?: Record<string, unknown> | Record<string, unknown>[];
}

const SITE_NAME = "One Day Job";
const DEFAULT_DESCRIPTION = "Find daily wage jobs near you or hire skilled local workers in Pune, Satara and across Maharashtra.";

function siteOrigin(): string | undefined {
  try {
    const url = new URL((import.meta.env.VITE_SITE_URL || "").trim());
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return undefined;
    return url.origin;
  } catch { return undefined; }
}

// Canonical URLs must stay on the configured public origin.
export function getSiteUrl(path: string): string | undefined {
  const origin = siteOrigin();
  if (!origin || !path.startsWith("/") || path.startsWith("//")) return undefined;
  try {
    const url = new URL(path, origin);
    if (url.origin !== origin) return undefined;
    url.search = "";
    url.hash = "";
    return url.href;
  } catch { return undefined; }
}

function getImageUrl(path?: string): string | undefined {
  if (!path) return undefined;
  try {
    const url = new URL(path, siteOrigin());
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}

export default function SEO({ title, description = DEFAULT_DESCRIPTION, canonicalPath, image, type = "website", noIndex = false, structuredData }: SEOProps) {
  const cleanTitle = title.trim() || SITE_NAME;
  const pageTitle = cleanTitle.toLowerCase().includes(SITE_NAME.toLowerCase()) ? cleanTitle : `${cleanTitle} | ${SITE_NAME}`;
  const pageDescription = description.replace(/\s+/g, " ").trim() || DEFAULT_DESCRIPTION;
  const canonicalUrl = canonicalPath ? getSiteUrl(canonicalPath) : undefined;
  const imageUrl = getImageUrl(image);
  // Fail closed until the final HTTPS origin and production flag are configured.
  const shouldNoIndex = noIndex || !import.meta.env.PROD || import.meta.env.VITE_ENV !== "production" || !canonicalUrl;
  return (
    <Helmet>
      <title>{pageTitle}</title>
      <meta name="description" content={pageDescription} />
      <meta name="robots" content={shouldNoIndex ? "noindex, nofollow" : "index, follow"} />
      {!shouldNoIndex && canonicalUrl && <link rel="canonical" href={canonicalUrl} />}
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={pageDescription} />
      <meta property="og:locale" content="en_IN" />
      {canonicalUrl && !shouldNoIndex && <meta property="og:url" content={canonicalUrl} />}
      {imageUrl && <meta property="og:image" content={imageUrl} />}
      <meta name="twitter:card" content={imageUrl ? "summary_large_image" : "summary"} />
      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={pageDescription} />
      {imageUrl && <meta name="twitter:image" content={imageUrl} />}
      {structuredData && !shouldNoIndex && <script type="application/ld+json">{JSON.stringify(structuredData).replace(/</g, "\\u003c")}</script>}
    </Helmet>
  );
}
