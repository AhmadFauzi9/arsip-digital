/** @type {import('next').NextConfig} */

// ambil BACKEND_URL dari env.local / env.production
const API_BASE = process.env.BACKEND_URL || "http://localhost:8084";

const nextConfig = {
  // async rewrites() {
  //   return [
  //     {
  //       source: "/api/:path*",
  //       destination: `${API_BASE}/api/:path*`,
  //     },
  //   ];
  // },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatar.iran.liara.run",
        pathname: "/public/**", // Opsional: untuk lebih spesifik
      },
    ],
  },
};

export default nextConfig;
