import type { NextConfig } from "next";

// Images are uploaded through server actions, so allow a few MB per save
// (Vercel caps request bodies at 4.5 MB).
const config: NextConfig = { experimental: { serverActions: { bodySizeLimit: "4mb" } } };

export default config;
