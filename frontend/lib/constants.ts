export const BRAND = {
    name: "Roomivo",
    tagline: "Where your heart wants to live",
    title: "Roomivo — Where your heart wants to live",
    description: "Rooms, studios and flatshares to rent in France. Papers checked, the official lease, signed online."
};

// Canonical site origin. Overridable per-environment via NEXT_PUBLIC_SITE_URL
// (e.g. preview deploys); falls back to the production domain.
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://roomivo.eu";
