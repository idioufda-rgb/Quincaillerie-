import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Rendu dynamique classique : toutes les pages dépendent de la session (cookies).
  cacheComponents: false,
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
