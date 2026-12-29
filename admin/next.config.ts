import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Support isolated build directory to prevent cache conflicts with running dev server
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

export default nextConfig;

