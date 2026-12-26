/* Single toggle to turn festive Christmas banner & snowfall on/off */
export const ENABLE_CHRISTMAS_EFFECTS = true;

export const CATEGORIES = [
  {
    id: "Fiction",
    name: "Fiction",
    desc: "Coastal letters, river tales & novels",
    tint: "#faeee9",
    ink: "#b84a27",
  },
  {
    id: "Business/Money",
    name: "Business/Money",
    desc: "Simple rupee habits & small shops",
    tint: "#e9f3ee",
    ink: "#1c4b3e",
  },
  {
    id: "Self-Help",
    name: "Self-Help",
    desc: "Quiet mornings & practical routines",
    tint: "#f8f2e4",
    ink: "#875a16",
  },
  {
    id: "Children's books",
    name: "Children's books",
    desc: "Illustrated bedtime & wonder stories",
    tint: "#eef2f8",
    ink: "#2d4c77",
  },
  {
    id: "Regional language books",
    name: "Regional language books",
    desc: "Bilingual editions across India",
    tint: "#f4eef6",
    ink: "#61396e",
  },
];

export const SHELVES = [
  { key: "trending", id: "trending", title: "Now Trending", desc: "Fresh stories and practical guides readers are opening today." },
  { key: "bestsellers", id: "bestsellers", title: "Best Sellers", desc: "Most-loved sample picks from readers across India." },
  { key: "new", id: "new-arrivals", title: "New Arrivals", desc: "Recently added releases, including bilingual and children's reads." },
  { key: "awards", id: "award-winners", title: "Award Winners", desc: "Standout sample editions celebrated for craft and clarity." },
];

export function formatRupees(amount) {
  const num = Math.round(Number(amount) || 0);
  return "₹" + num.toLocaleString("en-IN");
}

export function normalizeAssetUrl(path) {
  if (!path) return "/assets/covers/b01.jpg";
  if (/^(https?:|data:|\/)/i.test(path)) return path;
  return "/" + path.replace(/^\/+/, "");
}
