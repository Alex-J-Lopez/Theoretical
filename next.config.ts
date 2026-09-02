import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';

loadEnvConfig(process.cwd());

/** Parses a comma-separated list of dev origins from an env var. */
function parseAllowedDevOrigins(value: string | undefined): string[] {
  if (!value?.trim()) {
    return [];
  }

  return value
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
}

const allowedDevOrigins = parseAllowedDevOrigins(
  process.env.ALLOWED_DEV_ORIGINS,
);

const nextConfig: NextConfig = {
  serverExternalPackages: [
    '@actual-app/api',
    '@actual-app/core',
    'better-sqlite3',
  ],
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
  devIndicators: false,
};

export default nextConfig;
