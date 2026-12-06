import type { MetadataRoute } from "next";

/** A private gift app: no crawler may read any page. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
