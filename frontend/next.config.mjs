/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone', // imagem Docker enxuta
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
