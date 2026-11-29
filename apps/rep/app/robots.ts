import type { MetadataRoute } from "next";

/** A private, signed-in app: keep every page (including /login) out of search engines. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
