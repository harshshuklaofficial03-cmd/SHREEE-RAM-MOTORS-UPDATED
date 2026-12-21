/** @type {import('next').NextConfig} */
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

const nextConfig = (phase) => {
  const isFrontend = process.env.SRM_DEPLOYMENT_TARGET === 'frontend';
  let backendOrigin;
  if (isFrontend) {
    let backend;
    try {
      backend = new URL(process.env.BACKEND_URL || '');
    } catch {
      throw new Error('Set BACKEND_URL to the Vercel backend origin before building the frontend.');
    }
    const localHttp = backend.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(backend.hostname);
    if (backend.protocol !== 'https:' && !localHttp) {
      throw new Error('BACKEND_URL must use HTTPS outside local development.');
    }
    if (backend.username || backend.password || backend.pathname !== '/' || backend.search || backend.hash) {
      throw new Error('BACKEND_URL must contain only the backend origin.');
    }
    backendOrigin = backend.origin;
  }

  return {
    // Keep production builds from replacing chunks used by a running dev server.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    reactStrictMode: true,
    transpilePackages: ['@srm/config', '@srm/types', '@srm/validation'],
    // Keep browser requests same-origin so HttpOnly staff cookies work across hosts.
    async rewrites() {
      return {
        beforeFiles: backendOrigin ? [{ source: '/api/:path*', destination: `${backendOrigin}/api/:path*` }] : [],
        afterFiles: [],
        fallback: [],
      };
    },
    images: {
      formats: ['image/webp'],
      remotePatterns: [
        { protocol: 'https', hostname: 'images.unsplash.com' },
        { protocol: 'https', hostname: 'images.pexels.com' },
      ],
    },
  };
};

module.exports = nextConfig;
