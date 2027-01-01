/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/backend/:path*",
          destination: "/api/backend/:path*",
        },
      ],
    };
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
