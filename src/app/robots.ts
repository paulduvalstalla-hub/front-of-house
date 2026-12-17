import type { MetadataRoute } from "next";

// Reviews from Tripadvisor must stay out of search engines, and they only arrive through /api.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard/", "/demo"] } };
}
