import type { NextConfig } from 'next';

// The API sets an httpOnly session cookie, so the browser must talk to it same-origin.
// Every /api request is forwarded to the backend (see frontend/README.md).
const backend = process.env.BACKEND_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
