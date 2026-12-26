/* Dynamic SEO helper for React SPA routes (Issue #49) */
export const SITE_ORIGIN = "https://e-book-one-sigma.vercel.app";

function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("meta");
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
}

function upsertCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

export function applyPageSeo({
  title,
  description,
  path = "/",
  noindex = false,
  image = `${SITE_ORIGIN}/assets/hero-banner.jpg`,
  ogType = "website",
  jsonLd = null,
}) {
  const fullUrl = `${SITE_ORIGIN}${path.startsWith("/") ? path : "/" + path}`;
  if (title) document.title = title;
  if (description) {
    upsertMeta('meta[name="description"]', { name: "description", content: description });
    upsertMeta('meta[property="og:description"]', { property: "og:description", content: description });
    upsertMeta('meta[name="twitter:description"]', { name: "twitter:description", content: description });
  }
  upsertMeta('meta[name="robots"]', { name: "robots", content: noindex ? "noindex, follow" : "index, follow" });
  upsertCanonical(fullUrl);
  upsertMeta('meta[property="og:type"]', { property: "og:type", content: ogType });
  upsertMeta('meta[property="og:url"]', { property: "og:url", content: fullUrl });
  upsertMeta('meta[property="og:title"]', { property: "og:title", content: title || "Medhira — Indian E-Book Store" });
  upsertMeta('meta[property="og:image"]', { property: "og:image", content: image });
  upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: title || "Medhira — Indian E-Book Store" });
  upsertMeta('meta[name="twitter:image"]', { name: "twitter:image", content: image });

  const oldLd = document.head.querySelector('script[data-route-ld="1"]');
  if (oldLd) oldLd.remove();
  if (jsonLd) {
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.setAttribute("data-route-ld", "1");
    s.textContent = JSON.stringify(jsonLd);
    document.head.appendChild(s);
  }
}
