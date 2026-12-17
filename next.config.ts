import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The page's name before the whole app ran on real reviews.
  redirects: async () => [
    { source: "/dashboard/real-reviews", destination: "/dashboard/any-restaurant", permanent: true },
  ],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
