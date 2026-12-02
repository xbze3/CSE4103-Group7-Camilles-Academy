import type { NextConfig } from 'next';

// The API sets an httpOnly session cookie, so the browser must talk to it same-origin.
// Every /api request is forwarded to the backend (see frontend/README.md).
const backend = process.env.BACKEND_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  turbopack: { root: process.cwd() },
  experimental: {
    // Uploads pass through the /api rewrite. Next cuts proxied bodies at 10 MB by default; the
    // academy's upload limit can be set up to 100 MB, and the backend enforces the real limit.
    proxyClientMaxBodySize: '101mb',
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
