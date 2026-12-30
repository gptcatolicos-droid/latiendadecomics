/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { cpus: 2 },
  images: {
    // Allow any external domain — product images come from many CDNs
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
    unoptimized: true,
  },
};

module.exports = nextConfig;
