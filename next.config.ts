import type { NextConfig } from "next";

const mediaBase = process.env.S3_PUBLIC_BASE_URL ? new URL(process.env.S3_PUBLIC_BASE_URL) : null;
const mediaProtocol = mediaBase?.protocol === "http:" ? "http" : mediaBase?.protocol === "https:" ? "https" : null;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: mediaBase && mediaProtocol
      ? [{ protocol: mediaProtocol, hostname: mediaBase.hostname }]
      : [],
  },
};

export default nextConfig;
