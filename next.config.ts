import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The address used before jobs.annastack.com. Earlier emails link to it, and sign-in only works on the new one.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "job-search\\..*\\.sslip\\.io" }],
        destination: "https://jobs.annastack.com/:path*",
        permanent: false,
      },
    ];
  },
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
