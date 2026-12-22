/** @type {import('next').NextConfig} */
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

const nextConfig = (phase) => {
  return {
    // Keep production builds from replacing chunks used by a running dev server.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    reactStrictMode: true,
    transpilePackages: ['@srm/config', '@srm/types', '@srm/validation'],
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
