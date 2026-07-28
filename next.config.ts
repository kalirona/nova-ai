import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  allowedDevOrigins: [
    'preview-chat-a8f062cc-dd5c-45a3-958a-290964789a0b.space-z.ai',
  ],
};

export default nextConfig;
