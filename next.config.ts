import type { NextConfig } from "next";
export default { turbopack: { root: import.meta.dirname }, serverExternalPackages: ["@electric-sql/pglite"] } satisfies NextConfig;
