/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { instrumentationHook: true },
  async headers() {
    return ['/jarvis/:path*','/admin/:path*','/checkout/:path*','/confirmacion/:path*','/api/:path*'].map(source=>({
      source, headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]
    }));
  },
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
