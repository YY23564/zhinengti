import type { NextConfig } from 'next';
const config: NextConfig = {
  output: 'standalone',
  outputFileTracingIncludes: { '/api/*': ['./data/**/*.txt'] },
  poweredByHeader: false,
  devIndicators: false,
};
export default config;
