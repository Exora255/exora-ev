import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,          // avoid double-mounting the WebGL canvas in dev
  transpilePackages: ['three'],
  webpack: (config) => {           // '@/…' alias (TypeScript 7 dropped baseUrl, which Next used to resolve it)
    config.resolve.alias['@'] = root;
    return config;
  },
  async headers() {
    return [
      {
        source: '/(models|draco|lightmaps|textures|site|projects)/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};
export default nextConfig;
