import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    '/api/**': ['./lib/skills/seed.ts'],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '64mb',
    },
  },
};

export default nextConfig;
